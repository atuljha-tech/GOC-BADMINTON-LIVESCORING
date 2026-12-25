import { AppSettings, GocExportBundle, IndividualMatch, Tournament } from '@/types';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultPointsPerSet: 15,
  defaultSetsPerFixture: 3,
  defaultWinByTwo: false,
  defaultTeamsCount: 4,
  defaultPlayersPerTeam: 6,
  enforceParticipationRule: true,
  accentStyle: 'royal-lime',
  showCourtAnimations: true,
};

/**
 * Storage abstraction layer designed so LocalStorage can be swapped for MongoDB
 * (via MongoRepository / API routes) with zero changes to UI or scoring engines.
 */
export interface StorageRepository {
  readonly backendName: 'localStorage' | 'mongodb';

  // Tournaments
  listTournaments(): Promise<Tournament[]>;
  getTournament(id: string): Promise<Tournament | null>;
  saveTournament(tournament: Tournament): Promise<Tournament>;
  deleteTournament(id: string): Promise<void>;

  // Individual Matches
  listIndividualMatches(): Promise<IndividualMatch[]>;
  getIndividualMatch(id: string): Promise<IndividualMatch | null>;
  saveIndividualMatch(match: IndividualMatch): Promise<IndividualMatch>;
  deleteIndividualMatch(id: string): Promise<void>;

  // Settings
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<AppSettings>;

  // Backup / Portability
  exportAll(): Promise<GocExportBundle>;
  importBundle(bundle: GocExportBundle): Promise<{
    tournamentsImported: number;
    matchesImported: number;
  }>;
  resetAll(): Promise<void>;
}
