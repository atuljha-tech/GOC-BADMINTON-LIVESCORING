import { NextRequest, NextResponse } from 'next/server';
import { requireScorer } from '@/lib/auth';
import { callGroqVisionJson, isValidImageDataUrl } from '@/lib/ai/vision';

export interface ParsedTeamPlayer {
  name: string;
  isCaptain: boolean;
  isSubstitute: boolean;
}

export interface ParsedTeamRoster {
  teamName: string | null;
  players: ParsedTeamPlayer[];
}

function cleanName(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

export async function POST(req: NextRequest) {
  const denied = requireScorer(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      imageDataUrl?: string;
      teamNameHint?: string;
    };

    if (!isValidImageDataUrl(body?.imageDataUrl)) {
      return NextResponse.json(
        { error: 'Please upload a valid PNG, JPG, or WEBP image (under 4 MB after compression).' },
        { status: 400 }
      );
    }

    const hint = cleanName(body.teamNameHint);

    const systemPrompt = [
      'You are an expert OCR and badminton team roster parser.',
      'Extract the team name (if visible) and EVERY player name listed in the image.',
      'Strip numbering (like "1.", "2)"), bullets, emojis, or trailing roles from the player name itself.',
      'Mark isCaptain true if the player is labeled Captain / (C) / Cap / crown icon.',
      'Mark isSubstitute true if the player is labeled Sub / Substitute / Reserve / (S) / Bench.',
      'Never invent names that are not visible in the image.',
      'Respond strictly in valid JSON with exact keys:',
      '{',
      '  "teamName": string | null,',
      '  "players": [{"name": string, "isCaptain": boolean, "isSubstitute": boolean}]',
      '}',
    ].join(' ');

    const userPrompt = hint
      ? `Read this team roster image for team "${hint}". It may be a WhatsApp message screenshot, poster, table, or handwritten list. Extract all player names and indicate captain/substitute if marked.`
      : 'Read this team roster image carefully. It may be a WhatsApp message screenshot, poster, table, or handwritten list. Extract the team name (if shown) and all player names with captain/substitute flags if marked.';

    const raw = await callGroqVisionJson({
      imageDataUrl: body.imageDataUrl,
      systemPrompt,
      userPrompt,
    });

    const players: ParsedTeamPlayer[] = [];
    const seen = new Set<string>();
    if (Array.isArray(raw.players)) {
      for (const p of raw.players) {
        if (typeof p === 'string') {
          const name = cleanName(p);
          if (name && !seen.has(name.toLowerCase())) {
            seen.add(name.toLowerCase());
            players.push({ name, isCaptain: false, isSubstitute: false });
          }
          continue;
        }
        const obj = p as Record<string, unknown> | null;
        if (!obj) continue;
        const name = cleanName(obj.name);
        if (!name || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        players.push({
          name,
          isCaptain: Boolean(obj.isCaptain),
          isSubstitute: Boolean(obj.isSubstitute),
        });
      }
    }

    if (players.length === 0) {
      return NextResponse.json(
        {
          error:
            'Could not find any player names in that image. Try a clearer photo or add players manually.',
        },
        { status: 422 }
      );
    }

    const result: ParsedTeamRoster = {
      teamName: cleanName(raw.teamName) || null,
      players,
    };

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse team roster image.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
