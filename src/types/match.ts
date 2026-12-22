import { Team } from './team';
import { MatchSet, TeamSide } from './scoring';

export type MatchStatus = 'upcoming' | 'live' | 'completed';

export interface IndividualMatch {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  teamA: Team;
  teamB: Team;
  targetPoints: number;
  winByTwo: boolean;
  status: MatchStatus;
  set: MatchSet;
  winnerSide?: TeamSide | null;
  elapsedSeconds: number;
  isTimerRunning?: boolean;
  lastTimerStartedAt?: string | null;
}
