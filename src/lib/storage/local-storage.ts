import { AppSettings, GocExportBundle, IndividualMatch, TeamStanding, Tournament } from '@/types';
import { DEFAULT_APP_SETTINGS, StorageRepository } from './repository';
import { formatRatio } from '@/lib/utils/format';

const KEYS = {
  tournaments: 'goc_sports_tournaments_v1',
  matches: 'goc_sports_matches_v1',
  settings: 'goc_sports_settings_v1',
} as const;

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export class LocalStorageRepository implements StorageRepository {
  readonly backendName = 'localStorage' as const;

  async listTournaments(): Promise<Tournament[]> {
    const items = safeRead<Tournament[]>(KEYS.tournaments, []);
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getTournament(id: string): Promise<Tournament | null> {
    const items = await this.listTournaments();
    return items.find((t) => t.id === id) ?? null;
  }

  async saveTournament(tournament: Tournament): Promise<Tournament> {
    const items = safeRead<Tournament[]>(KEYS.tournaments, []);
    const updated: Tournament = { ...tournament, updatedAt: new Date().toISOString() };
    const idx = items.findIndex((t) => t.id === tournament.id);
    if (idx >= 0) {
      items[idx] = updated;
    } else {
      items.unshift(updated);
    }
    safeWrite(KEYS.tournaments, items);
    return updated;
  }

  async deleteTournament(id: string): Promise<void> {
    const items = safeRead<Tournament[]>(KEYS.tournaments, []);
    safeWrite(
      KEYS.tournaments,
      items.filter((t) => t.id !== id)
    );
  }

  async listIndividualMatches(): Promise<IndividualMatch[]> {
    const items = safeRead<IndividualMatch[]>(KEYS.matches, []);
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getIndividualMatch(id: string): Promise<IndividualMatch | null> {
    const items = await this.listIndividualMatches();
    return items.find((m) => m.id === id) ?? null;
  }

  async saveIndividualMatch(match: IndividualMatch): Promise<IndividualMatch> {
    const items = safeRead<IndividualMatch[]>(KEYS.matches, []);
    const updated: IndividualMatch = { ...match, updatedAt: new Date().toISOString() };
    const idx = items.findIndex((m) => m.id === match.id);
    if (idx >= 0) {
      items[idx] = updated;
    } else {
      items.unshift(updated);
    }
    safeWrite(KEYS.matches, items);
    return updated;
  }

  async deleteIndividualMatch(id: string): Promise<void> {
    const items = safeRead<IndividualMatch[]>(KEYS.matches, []);
    safeWrite(
      KEYS.matches,
      items.filter((m) => m.id !== id)
    );
  }

  async getSettings(): Promise<AppSettings> {
    const stored = safeRead<Partial<AppSettings>>(KEYS.settings, {});
    return { ...DEFAULT_APP_SETTINGS, ...stored };
  }

  async saveSettings(settings: AppSettings): Promise<AppSettings> {
    const merged = { ...DEFAULT_APP_SETTINGS, ...settings };
    safeWrite(KEYS.settings, merged);
    return merged;
  }

  async exportAll(): Promise<GocExportBundle> {
    const [tournaments, individualMatches, settings] = await Promise.all([
      this.listTournaments(),
      this.listIndividualMatches(),
      this.getSettings(),
    ]);
    return {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      type: 'full_backup',
      tournaments,
      individualMatches,
      settings,
    };
  }

  async importBundle(bundle: GocExportBundle): Promise<{
    tournamentsImported: number;
    matchesImported: number;
  }> {
    let tournamentsImported = 0;
    let matchesImported = 0;

    const existingTournaments = safeRead<Tournament[]>(KEYS.tournaments, []);
    const tournamentMap = new Map(existingTournaments.map((t) => [t.id, t]));

    if (bundle.tournament) {
      tournamentMap.set(bundle.tournament.id, bundle.tournament);
      tournamentsImported += 1;
    }
    if (Array.isArray(bundle.tournaments)) {
      for (const t of bundle.tournaments) {
        if (t && t.id && t.name && Array.isArray(t.teams)) {
          tournamentMap.set(t.id, t);
          tournamentsImported += 1;
        }
      }
    }
    safeWrite(KEYS.tournaments, Array.from(tournamentMap.values()));

    if (Array.isArray(bundle.individualMatches)) {
      const existingMatches = safeRead<IndividualMatch[]>(KEYS.matches, []);
      const matchMap = new Map(existingMatches.map((m) => [m.id, m]));
      for (const m of bundle.individualMatches) {
        if (m && m.id && m.teamA && m.teamB) {
          matchMap.set(m.id, m);
          matchesImported += 1;
        }
      }
      safeWrite(KEYS.matches, Array.from(matchMap.values()));
    }

    if (bundle.settings) {
      await this.saveSettings(bundle.settings);
    }

    return { tournamentsImported, matchesImported };
  }

  async resetAll(): Promise<void> {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(KEYS.tournaments);
    window.localStorage.removeItem(KEYS.matches);
    window.localStorage.removeItem(KEYS.settings);
  }
}

export function buildTournamentExportBundle(tournament: Tournament): GocExportBundle {
  return {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    type: 'single_tournament',
    tournament,
  };
}

export function buildStandingsCsv(tournamentName: string, standings: TeamStanding[]): string {
  const headers = [
    'Position',
    'Team',
    'Played',
    'Won',
    'Lost',
    'Tied',
    'Points Scored',
    'Points Conceded',
    'Point Difference',
    'Points Ratio',
    'Qualified For Final',
  ];
  const rows = standings.map((s) => [
    s.position,
    `"${s.team.name.replace(/"/g, '""')}"`,
    s.played,
    s.won,
    s.lost,
    s.tied,
    s.pointsScored,
    s.pointsConceded,
    s.pointDifference,
    formatRatio(s.pointsRatio),
    s.qualifiedForFinal ? 'Yes' : 'No',
  ]);
  return [
    `# ${tournamentName} - Standings`,
    headers.join(','),
    ...rows.map((r) => r.join(',')),
  ].join('\n');
}
