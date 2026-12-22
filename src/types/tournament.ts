import { Team } from './team';
import { MatchSet, TeamSide } from './scoring';

export type TournamentFormat = 'round_robin' | 'knockout' | 'custom';
export type FixtureStatus = 'upcoming' | 'live' | 'completed';
export type FixtureStage = 'league' | 'knockout' | 'final';

export interface Fixture {
  id: string;
  order: number;
  stage: FixtureStage;
  roundLabel?: string; // e.g., "Round 1", "Semi-Final 1", "Grand Final"
  teamAId: string;
  teamBId: string;
  status: FixtureStatus;
  sets: MatchSet[];
  /** Aggregate score across sets in this fixture */
  aggregateScoreA: number;
  aggregateScoreB: number;
  winnerTeamId?: string | null;
  winnerSide?: TeamSide | null;
  isTie?: boolean;
  participationOverridden?: boolean;
  participationOverrideReason?: string;
  startedAt?: string;
  completedAt?: string;
  elapsedSeconds: number;
}

export interface TournamentConfig {
  numberOfTeams: number;
  playersPerTeam: number;
  setsPerFixture: number; // Default 2
  pointsPerSet: number; // Default 15
  winByTwo: boolean; // Default false (straight target)
  finalistsCount: number; // Default 2
  finalSetsCount: number; // Default 2 (or 3 for tiebreak decider)
  enforceParticipationRule: boolean; // Default true
}

export interface Tournament {
  id: string;
  name: string;
  date: string;
  venue: string;
  description?: string;
  format: TournamentFormat;
  config: TournamentConfig;
  teams: Team[];
  fixtures: Fixture[];
  finalFixture?: Fixture | null;
  /** Organiser manual tiebreak ordering of team IDs when all statistical tiebreakers are equal */
  manualTiebreakOrder?: string[];
  status: 'setup' | 'league' | 'finals_ready' | 'finals_live' | 'completed';
  championTeamId?: string | null;
  runnerUpTeamId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeamStanding {
  position: number;
  team: Team;
  played: number;
  won: number;
  lost: number;
  tied: number;
  pointsScored: number;
  pointsConceded: number;
  pointDifference: number;
  pointsRatio: number; // pointsScored / pointsConceded (or pointsScored if conceded === 0)
  qualifiedForFinal: boolean;
  tiedOnAllStats?: boolean;
}

export interface PlayerStats {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamLogoPreset?: import('./team').TeamLogoPreset;
  teamLogoDataUrl?: string;
  isCaptain?: boolean;
  totalPointsWon: number; // Manually attributed winning shots
  smashWinners: number;
  dropWinners: number;
  netWinners: number;
  matchesPlayed: number;
  setsPlayed: number;
  setsWon: number;
  setsLost: number;
  participationPercentage: number; // % of team's completed/live fixtures participated in
}

export interface DoublesPairStats {
  pairKey: string; // canonical sorted "id1__id2"
  player1Id: string;
  player2Id: string;
  player1Name: string;
  player2Name: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamLogoPreset?: import('./team').TeamLogoPreset;
  teamLogoDataUrl?: string;
  matchesPlayed: number;
  setsPlayed: number;
  setsWon: number;
  setsLost: number;
  pointsScored: number;
  pointsConceded: number;
  pointDifference: number;
  winningPercentage: number;
}
