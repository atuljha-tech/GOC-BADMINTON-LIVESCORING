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
  fixturesSource?: 'image' | 'auto_generated';
  notes?: string;
}

function cleanName(value: unknown): string {
  return typeof value === 'string'
    ? value
        .replace(/^\s*(?:match|m|fixture|game)\s*#?\d+\s*[:.-]\s*/i, '')
        .replace(/\s+/g, ' ')
        .trim()
    : '';
}

function normalizeTeamKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function splitMatchString(text: string): [string, string] | null {
  const cleaned = text.replace(/^\s*(?:match|fixture|game|m)?\s*#?\d+\s*[:.)-]\s*/i, '').trim();
  const parts = cleaned.split(/\s+(?:vs\.?|v\/s|v\.?|x|versus|against)\s+|\s+[-–—]\s+/i);
  if (parts.length >= 2) {
    const a = cleanName(parts[0]);
    const b = cleanName(parts[1]);
    if (a && b) return [a, b];
  }
  return null;
}

function buildRoundRobinPairs(teams: string[]): ParsedFixtureItem[] {
  const result: ParsedFixtureItem[] = [];
  for (let i = 0; i < teams.length; i++) {
    for (let j = i + 1; j < teams.length; j++) {
      result.push({
        teamA: teams[i],
        teamB: teams[j],
        roundLabel: `Match ${result.length + 1}`,
      });
    }
  }
  return result;
}

function buildKnockoutPairs(teams: string[]): ParsedFixtureItem[] {
  const result: ParsedFixtureItem[] = [];
  for (let i = 0; i + 1 < teams.length; i += 2) {
    result.push({
      teamA: teams[i],
      teamB: teams[i + 1],
      roundLabel: teams.length <= 2 ? 'Final' : teams.length <= 4 ? 'Semi-Final' : `Match ${result.length + 1}`,
    });
  }
  return result;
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
      'Your MOST IMPORTANT job is to extract EVERY match fixture (teamA vs teamB) AND EVERY unique team name visible in the image.',
      'Look closely for matchups written as "Team A vs Team B", "Team A v/s Team B", "Team A - Team B", two columns in a table, or bracket pairings.',
      'Never invent fake teams or matchups that are not in the image.',
      'If a metadata field is not visible in the image, return null for it.',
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
      'IMPORTANT: Every teamA and teamB in fixtures must use the exact spelling from the teams array.',
      'Preserve the order of fixtures from top to bottom as shown in the image.',
    ].join(' ');

    const userPrompt =
      'Read this badminton tournament fixtures image carefully (table, poster, WhatsApp screenshot, bracket, or handwritten schedule). Extract the tournament name, venue, format, sets per match, points per set, players per team, ALL unique team names, and EVERY matchup as {"teamA": "...", "teamB": "...", "roundLabel": "..."}. Do not skip any row.';

    const raw = await callGroqVisionJson({
      imageDataUrl: body.imageDataUrl,
      systemPrompt,
      userPrompt,
    });

    // Fuzzy-safe team registry
    const seenTeams = new Map<string, string>();
    const registerTeam = (rawVal: unknown): string => {
      let rawStr = '';
      if (typeof rawVal === 'string') {
        rawStr = rawVal;
      } else if (rawVal && typeof rawVal === 'object' && 'name' in rawVal) {
        rawStr = String((rawVal as { name?: unknown }).name ?? '');
      }
      const cleaned = cleanName(rawStr);
      if (!cleaned) return '';
      const key = normalizeTeamKey(cleaned);
      if (!key) return '';
      const existing = seenTeams.get(key);
      if (existing) return existing;
      seenTeams.set(key, cleaned);
      return cleaned;
    };

    if (Array.isArray(raw.teams)) {
      for (const t of raw.teams) registerTeam(t);
    }

    // Read fixtures from multiple possible keys in case model varies phrasing
    const rawFixtureList =
      (Array.isArray(raw.fixtures) && raw.fixtures) ||
      (Array.isArray(raw.matches) && raw.matches) ||
      (Array.isArray(raw.schedule) && raw.schedule) ||
      (Array.isArray(raw.games) && raw.games) ||
      [];

    let fixtures: ParsedFixtureItem[] = [];
    for (let i = 0; i < rawFixtureList.length; i++) {
      const entry = rawFixtureList[i];
      let rawA: unknown;
      let rawB: unknown;
      let roundLabel = '';

      if (typeof entry === 'string') {
        const pair = splitMatchString(entry);
        if (!pair) continue;
        [rawA, rawB] = pair;
      } else if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        roundLabel = cleanName(obj.roundLabel ?? obj.round ?? obj.label ?? obj.matchNumber);
        rawA = obj.teamA ?? obj.team_a ?? obj.team1 ?? obj.home ?? obj.sideA;
        rawB = obj.teamB ?? obj.team_b ?? obj.team2 ?? obj.away ?? obj.sideB;

        if ((!rawA || !rawB) && typeof (obj.match ?? obj.fixture ?? obj.teams ?? obj.pair) === 'string') {
          const pair = splitMatchString(String(obj.match ?? obj.fixture ?? obj.teams ?? obj.pair));
          if (pair) [rawA, rawB] = pair;
        } else if ((!rawA || !rawB) && Array.isArray(obj.teams) && obj.teams.length >= 2) {
          rawA = obj.teams[0];
          rawB = obj.teams[1];
        }
      }

      const teamA = registerTeam(rawA);
      const teamB = registerTeam(rawB);
      if (!teamA || !teamB || normalizeTeamKey(teamA) === normalizeTeamKey(teamB)) continue;

      fixtures.push({
        teamA,
        teamB,
        roundLabel: roundLabel || `Match ${fixtures.length + 1}`,
      });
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
        : 'round_robin';

    let fixturesSource: ParsedTournamentFixtures['fixturesSource'] = 'image';
    let notes = cleanName(raw.notes) || undefined;

    if (fixtures.length === 0) {
      fixturesSource = 'auto_generated';
      fixtures =
        format === 'knockout' ? buildKnockoutPairs(teams) : buildRoundRobinPairs(teams);
      notes =
        notes ||
        `No explicit pairings were detected in the image, so ${fixtures.length} ${
          format === 'knockout' ? 'knockout' : 'round-robin'
        } fixtures were auto-generated from the ${teams.length} teams.`;
    }

    const result: ParsedTournamentFixtures = {
      tournamentName: cleanName(raw.tournamentName) || 'GOC Badminton Tournament',
      venue: cleanName(raw.venue) || 'GOC Main Court',
      format,
      setsPerFixture: clampInt(raw.setsPerFixture, defaultSets, 1, 7),
      pointsPerSet: clampInt(raw.pointsPerSet, defaultPoints, 1, 50),
      playersPerTeam: clampInt(raw.playersPerTeam, defaultPlayers, 2, 12),
      teams,
      fixtures,
      fixturesSource,
      notes,
    };

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse fixtures image.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
