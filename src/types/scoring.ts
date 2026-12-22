export type ShotType =
  | 'smash'
  | 'drop'
  | 'net'
  | 'opponent_error'
  | 'other';

export type TeamSide = 'A' | 'B';

export interface PointEvent {
  id: string;
  type: 'point' | 'correction' | 'pair_change';
  timestamp: string; // ISO string
  scoringTeam?: TeamSide;
  shotType?: ShotType;
  /** Manually attributed player who hit the winning shot (if specified) */
  playerId?: string;
  /** Active pairs at the time of the event */
  teamAPairIds: [string, string];
  teamBPairIds: [string, string];
  /** Score snapshot after this event */
  scoreAfterA: number;
  scoreAfterB: number;
  /** Optional description for corrections or pair changes */
  note?: string;
}

export interface SetPairChange {
  timestamp: string;
  teamAPairIds: [string, string];
  teamBPairIds: [string, string];
}

export interface MatchSet {
  id: string;
  setNumber: number;
  targetPoints: number;
  winByTwo: boolean;
  teamAPairIds: [string, string];
  teamBPairIds: [string, string];
  /** All pair IDs that actually took court in this set (for participation tracking if pair changed mid-set) */
  teamAParticipantIds: string[];
  teamBParticipantIds: string[];
  teamAScore: number;
  teamBScore: number;
  status: 'upcoming' | 'live' | 'completed';
  winnerSide?: TeamSide | null;
  startedAt?: string;
  completedAt?: string;
  events: PointEvent[];
}
