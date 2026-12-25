import { NextRequest, NextResponse } from 'next/server';
import { isAuthenticatedRequest, unauthorizedResponse } from '@/lib/auth';
import { getGroqApiKeys, shouldFailoverStatus } from '@/lib/ai/groq-keys';
import type { InsightContextType } from '@/lib/ai/build-summary';

interface InsightsRequestBody {
  contextType: InsightContextType;
  summary: Record<string, unknown>;
}

const CONTEXT_INSTRUCTIONS: Record<InsightContextType, string> = {
  individual_match:
    'Analyze this badminton doubles match: score momentum, active pair performance, shot-winner tendencies (smash/drop/net), and what each pair needs to close out or turn around the set.',
  tournament_overview:
    'Analyze this GOC cumulative-points badminton tournament: leading teams, qualification outlook for Top 2 finals, remaining fixture impact, and standout players/pairs.',
  live_scoring:
    'Analyze this live badminton fixture: set-by-set scoring flow, aggregate point race (every point counts toward standings), and tactical notes for the active pairs.',
  standings:
    'Analyze the cumulative points table: Top 2 finalist race, point difference/ratio margins, tiebreak risks, and what trailing teams need in remaining fixtures.',
  player_leaderboard:
    'Analyze the player & doubles pair leaderboards: Best Smasher race, manually attributed shot efficiency, participation spread, and strongest doubles pair chemistry.',
};

export async function POST(req: NextRequest) {
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
  const apiKeys = getGroqApiKeys();
  if (apiKeys.length === 0) {
    return NextResponse.json(
      { error: 'GROQ_API_KEY is not configured on the server.' },
      { status: 500 }
    );
  }

  try {
    const body = (await req.json()) as InsightsRequestBody;
    if (!body?.contextType || !body?.summary) {
      return NextResponse.json({ error: 'Missing insight context or summary.' }, { status: 400 });
    }

    const instruction =
      CONTEXT_INSTRUCTIONS[body.contextType] ?? CONTEXT_INSTRUCTIONS.tournament_overview;

    const systemPrompt = [
      'You are GOC Sports Analyst, a concise badminton tournament & doubles analyst.',
      'Only cite numbers, player names, and team names actually present in the provided JSON data.',
      'Never invent scores or pretend to modify official results.',
      'Respond strictly in valid JSON with exact keys: {"headline": string, "highlightStat": string, "bullets": string[]}.',
      'Keep headline under 10 words, highlightStat a short 2-5 word badge (e.g., "+14 Pt Margin" or "Set 2 Decider"), and bullets strictly 3 concise sentences (under 24 words each).',
    ].join(' ');

    const callGroq = async (apiKey: string, model: string) =>
      fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.35,
          max_completion_tokens: 900,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `${instruction}\n\nData:\n${JSON.stringify(body.summary)}`,
            },
          ],
        }),
      });

    const candidateModels = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b'];
    let groqRes: Response | null = null;
    for (const model of candidateModels) {
      let modelSucceeded = false;
      for (const apiKey of apiKeys) {
        groqRes = await callGroq(apiKey, model);
        if (groqRes.ok) {
          modelSucceeded = true;
          break;
        }
        if (!shouldFailoverStatus(groqRes.status)) {
          break;
        }
      }
      if (modelSucceeded) break;
    }

    if (!groqRes || !groqRes.ok) {
      const status = groqRes ? groqRes.status : 502;
      const errText = groqRes ? await groqRes.text() : 'No response';
      return NextResponse.json(
        { error: `Groq API error (${status}): ${errText.slice(0, 180)}` },
        { status: 502 }
      );
    }

    const data = (await groqRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) {
      return NextResponse.json({ error: 'Empty response from Groq API.' }, { status: 502 });
    }

    const parsed = JSON.parse(rawContent) as {
      headline?: string;
      highlightStat?: string;
      bullets?: string[];
    };

    return NextResponse.json({
      headline: parsed.headline || 'Match & Tournament Pulse',
      highlightStat: parsed.highlightStat || 'Live Analysis',
      bullets: Array.isArray(parsed.bullets) ? parsed.bullets.slice(0, 4) : [],
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate AI insights';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
