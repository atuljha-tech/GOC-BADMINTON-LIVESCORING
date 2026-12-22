export interface AppSettings {
  defaultPointsPerSet: number;
  defaultSetsPerFixture: number;
  defaultWinByTwo: boolean;
  defaultTeamsCount: number;
  defaultPlayersPerTeam: number;
  enforceParticipationRule: boolean;
  accentStyle: 'royal-lime' | 'coral-navy';
  showCourtAnimations: boolean;
}

export interface GocExportBundle {
  version: string;
  exportedAt: string;
  type: 'single_tournament' | 'full_backup';
  tournament?: import('./tournament').Tournament;
  tournaments?: import('./tournament').Tournament[];
  individualMatches?: import('./match').IndividualMatch[];
  settings?: AppSettings;
}
