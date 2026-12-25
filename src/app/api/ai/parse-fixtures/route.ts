import { NextRequest, NextResponse } from 'next/server';
import { requireScorer } from '@/lib/auth';
import { callGroqVisionJson, isValidImageDataUrl } from '@/lib/ai/vision';

export interface ParsedFixtureItem {
  teamA: string;
  teamB: string;
  roundLabel: string;
}

export interface ParsedTournamentFixtures {
  tournamentName: string;
  venue: string;
  format: 'round_robin' | 'knockout' | 'custom';
  setsPerFixture: number;
  pointsPerSet: number;
  playersPerTeam: number;
  teams: string[];
  fixtures: ParsedFixtureItem[];
  notes?: string;
}

function cleanName(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export async function POST(req: NextRequest) {
  const denied = requireScorer(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      imageDataUrl?: string;
      defaults?: {
        setsPerFixture?: number;
        pointsPerSet?: number;
        playersPerTeam?: number;
      };
    };

    if (!isValidImageDataUrl(body?.imageDataUrl)) {
      return NextResponse.json(
        { error: 'Please upload a valid PNG, JPG, or WEBP image (under 4 MB after compression).' },
        { status: 400 }
      );
    }

    const defaultSets = clampInt(body.defaults?.setsPerFixture, 3, 1, 7);
    const defaultPoints = clampInt(body.defaults?.pointsPerSet, 15, 1, 50);
    const defaultPlayers = clampInt(body.defaults?.playersPerTeam, 6, 2, 12);

    const systemPrompt = [
      'You are an expert OCR and badminton tournament schedule parser.',
      'Extract all visible tournament details, unique team names, and match fixtures accurately from the provided image.',
      'Never invent fake teams or matchups that are not present in the image.',
      'If a field is not shown in the image, return null for it.',
      'Respond strictly in valid JSON with exact keys:',
      '{',
      '  "tournamentName": string | null,',
      '  "venue": string | null,',
      '  "format": "round_robin" | "knockout" | "custom" | null,',
      '  "setsPerFixture": number | null,',
      '  "pointsPerSet": number | null,',
      '  "playersPerTeam": number | null,',
      '  "teams": string[],',
      '  "fixtures": [{"teamA": string, "teamB": string, "roundLabel": string | null}],',
      '  "notes": string | null',
      '}',
      'Ensure every teamA and teamB in fixtures matches the exact spelling in the teams array.',
      'Preserve the order of fixtures from top to bottom as shown in the image.',
    ].join(' ');

    const userPrompt =
      'Read this badminton tournament fixtures image carefully (it may be a table, poster, WhatsApp screenshot, bracket, or handwritten schedule). Extract the tournament name, venue, format, sets per match, points per set, players per team, all unique team names, and every matchup (teamA vs teamB with round/match label if visible).';

    const raw = await callGroqVisionJson({
      imageDataUrl: body.imageDataUrl,
      systemPrompt,
      userPrompt,
    });

    // Normalize teams & fixtures cleanly
    const seenTeams = new Map<string, string>();
    const addTeam = (rawName: unknown): string => {
      const cleaned = cleanName(rawName);
      if (!cleaned) return '';
      const key = cleaned.toLowerCase();
      const existing = seenTeams.get(key);
      if (existing) return existing;
      seenTeams.set(key, cleaned);
      return cleaned;
    };

    if (Array.isArray(raw.teams)) {
      for (const t of raw.teams) addTeam(t);
    }

    const fixtures: ParsedFixtureItem[] = [];
    if (Array.isArray(raw.fixtures)) {
      for (let i = 0; i < raw.fixtures.length; i++) {
        const item = raw.fixtures[i] as Record<string, unknown> | null;
        if (!item) continue;
        const teamA = addTeam(item.teamA);
        const teamB = addTeam(item.teamB);
        if (!teamA || !teamB || teamA.toLowerCase() === teamB.toLowerCase()) continue;
        const roundLabel = cleanName(item.roundLabel) || `Match ${fixtures.length + 1}`;
        fixtures.push({ teamA, teamB, roundLabel });
      }
    }

    const teams = Array.from(seenTeams.values());
    if (teams.length < 2) {
      return NextResponse.json(
        {
          error:
            'Could not find at least 2 team names in that image. Try a clearer photo or add teams manually.',
        },
        { status: 422 }
      );
    }

    const rawFormat = typeof raw.format === 'string' ? raw.format.toLowerCase() : '';
    const format: ParsedTournamentFixtures['format'] =
      rawFormat === 'knockout' || rawFormat === 'custom' || rawFormat === 'round_robin'
        ? rawFormat
        : fixtures.length > 0
        ? 'round_robin'
        : 'custom';

    const result: ParsedTournamentFixtures = {
      tournamentName: cleanName(raw.tournamentName) || 'GOC Badminton Tournament',
      venue: cleanName(raw.venue) || 'GOC Main Court',
      format,
      setsPerFixture: clampInt(raw.setsPerFixture, defaultSets, 1, 7),
      pointsPerSet: clampInt(raw.pointsPerSet, defaultPoints, 1, 50),
      playersPerTeam: clampInt(raw.playersPerTeam, defaultPlayers, 2, 12),
      teams,
      fixtures,
      notes: cleanName(raw.notes) || undefined,
    };

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse fixtures image.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
