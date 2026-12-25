/**
 * Shared Groq Vision helper for extracting structured JSON from photos
 * (fixtures sheets, screenshots, handwritten schedules, team rosters).
 */

const VISION_MODELS = [
  'qwen/qwen3.8-27b',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
];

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

export async function callGroqVisionJson({
  imageDataUrl,
  systemPrompt,
  userPrompt,
}: {
  imageDataUrl: string;
  systemPrompt: string;
  userPrompt: string;
}): Promise<Record<string, unknown>> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured on the server.');
  }

  let lastError = 'No vision model responded successfully.';

  for (const model of VISION_MODELS) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_completion_tokens: 2048,
          response_format: { type: 'json_object' },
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
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        lastError = `Model ${model} error (${res.status}): ${text.slice(0, 180)}`;
        continue;
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        lastError = `Model ${model} returned an empty response.`;
        continue;
      }

      return extractJsonObject(content);
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(lastError);
}

export function isValidImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^data:image\/(png|jpe?g|webp);base64,/i.test(value) && value.length < 4_200_000;
}
