import { getGroqApiKeys, parseRetryAfterMs, shouldFailoverStatus } from './groq-keys';

/**
 * Shared Groq Vision helper for extracting structured JSON from photos
 * (fixtures sheets, screenshots, handwritten schedules, team rosters).
 *
 * Uses live Groq vision model (`qwen/qwen3.8-27b`, overridable via GROQ_VISION_MODEL)
 * and automatically rotates across all configured Groq API keys on 401/403/429/5xx.
 */
function getVisionModels(): string[] {
  const custom = process.env.GROQ_VISION_MODEL?.trim();
  const defaults = ['qwen/qwen3.8-27b'];
  return custom ? [custom, ...defaults.filter((m) => m !== custom)] : defaults;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  // Strip reasoning blocks if model emits <think>...</think>
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  // Strip markdown code fences if present
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    cleaned = fenceMatch[1].trim();
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  const parsed = JSON.parse(cleaned) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('AI response did not return a JSON object.');
  }
  return parsed as Record<string, unknown>;
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function callGroqVisionJson({
  imageDataUrl,
  systemPrompt,
  userPrompt,
}: {
  imageDataUrl: string;
  systemPrompt: string;
  userPrompt: string;
}): Promise<Record<string, unknown>> {
  const keys = getGroqApiKeys();
  if (keys.length === 0) {
    throw new Error(
      'GROQ_API_KEY is not configured on the server. Add GROQ_API_KEY (and optional GROQ_API_KEY_2 / GROQ_API_KEY_3) in your environment variables.'
    );
  }

  const models = getVisionModels();
  let lastError = 'No Groq vision model responded successfully.';
  let allRateLimited = true;
  let shortestRetryMs = Infinity;

  const runRequest = async (apiKey: string, model: string, useJsonFormat: boolean) => {
    const payload: Record<string, unknown> = {
      model,
      temperature: 0.1,
      max_completion_tokens: 4096,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: userPrompt },
            {
              type: 'image_url',
              image_url: { url: imageDataUrl },
            },
          ],
        },
      ],
    };
    if (useJsonFormat) {
      payload.response_format = { type: 'json_object' };
    }
    return fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    allRateLimited = true;
    shortestRetryMs = Infinity;

    for (const model of models) {
      for (let kIdx = 0; kIdx < keys.length; kIdx++) {
        const apiKey = keys[kIdx];
        try {
          let res = await runRequest(apiKey, model, true);

          // Some vision requests reject response_format=json_object; retry cleanly without it
          if (res.status === 400) {
            const firstErr = await res.text();
            if (/response_format|json/i.test(firstErr)) {
              res = await runRequest(apiKey, model, false);
            } else {
              allRateLimited = false;
              lastError = `Groq error (400): ${firstErr.slice(0, 200)}`;
              continue;
            }
          }

          if (!res.ok) {
            const text = await res.text();
            if (res.status === 429) {
              const retryMs = parseRetryAfterMs(text);
              if (retryMs !== null) {
                shortestRetryMs = Math.min(shortestRetryMs, retryMs);
              }
              lastError = 'AI rate limit reached temporarily. Please wait a few seconds and try again.';
              continue;
            }
            allRateLimited = false;
            lastError = `Groq API error (${res.status}): ${text.slice(0, 200)}`;
            if (shouldFailoverStatus(res.status)) {
              continue;
            }
            continue;
          }

          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = data.choices?.[0]?.message?.content;
          if (!content) {
            allRateLimited = false;
            lastError = `Model ${model} returned an empty response.`;
            continue;
          }

          return extractJsonObject(content);
        } catch (err) {
          allRateLimited = false;
          lastError = err instanceof Error ? err.message : String(err);
        }
      }
    }

    // If every configured key hit a short per-minute rate limit, wait briefly and retry once
    if (attempt === 0 && allRateLimited && shortestRetryMs > 0 && shortestRetryMs <= 6500) {
      await sleep(shortestRetryMs + 250);
      continue;
    }
    break;
  }

  throw new Error(lastError);
}

export function isValidImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^data:image\/(png|jpe?g|webp);base64,/i.test(value) && value.length < 4_200_000;
}
