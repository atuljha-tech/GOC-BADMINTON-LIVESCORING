import { MatchSet, PointEvent, ShotType, TeamSide } from '@/types';
import { generateId } from '@/lib/utils/id';

/**
 * Determines if a set has reached completion based on targetPoints and winByTwo rules.
 */
export function checkSetWinner(
  scoreA: number,
  scoreB: number,
  targetPoints: number,
  winByTwo: boolean
): TeamSide | null {
  if (winByTwo) {
    if (scoreA >= targetPoints && scoreA - scoreB >= 2) return 'A';
    if (scoreB >= targetPoints && scoreB - scoreA >= 2) return 'B';
    // Badminton safety cap at 30 when target is 21, or target + 9
    const cap = targetPoints + 9;
    if (scoreA >= cap && scoreA > scoreB) return 'A';
    if (scoreB >= cap && scoreB > scoreA) return 'B';
    return null;
  }

  if (scoreA >= targetPoints && scoreA > scoreB) return 'A';
  if (scoreB >= targetPoints && scoreB > scoreA) return 'B';
  return null;
}

/**
 * Creates a fresh MatchSet ready for pair selection or live play.
 */
export function createMatchSet(params: {
  setNumber: number;
  targetPoints: number;
  winByTwo: boolean;
  teamAPairIds: [string, string];
  teamBPairIds: [string, string];
  status?: 'upcoming' | 'live' | 'completed';
}): MatchSet {
  const { setNumber, targetPoints, winByTwo, teamAPairIds, teamBPairIds, status = 'upcoming' } = params;
  return {
    id: generateId('set'),
    setNumber,
    targetPoints,
    winByTwo,
    teamAPairIds,
    teamBPairIds,
    teamAParticipantIds: status === 'live' ? Array.from(new Set(teamAPairIds.filter(Boolean))) : [],
    teamBParticipantIds: status === 'live' ? Array.from(new Set(teamBPairIds.filter(Boolean))) : [],
    teamAScore: 0,
    teamBScore: 0,
    status,
    winnerSide: null,
    startedAt: status === 'live' ? new Date().toISOString() : undefined,
    events: [],
  };
}

/**
 * Records a point event for Team A or Team B and evaluates set completion.
 * Prevents scoring if the set is already completed.
 */
export function applyPointToSet(
  set: MatchSet,
  params: {
    scoringTeam: TeamSide;
    shotType?: ShotType;
    playerId?: string;
  }
): MatchSet {
  if (set.status === 'completed') {
    return set;
  }

  const nextA = params.scoringTeam === 'A' ? set.teamAScore + 1 : set.teamAScore;
  const nextB = params.scoringTeam === 'B' ? set.teamBScore + 1 : set.teamBScore;
  const now = new Date().toISOString();

  const event: PointEvent = {
    id: generateId('evt'),
    type: 'point',
    timestamp: now,
    scoringTeam: params.scoringTeam,
    shotType: params.shotType ?? 'other',
    playerId: params.playerId || undefined,
    teamAPairIds: [...set.teamAPairIds] as [string, string],
    teamBPairIds: [...set.teamBPairIds] as [string, string],
    scoreAfterA: nextA,
    scoreAfterB: nextB,
  };

  const winner = checkSetWinner(nextA, nextB, set.targetPoints, set.winByTwo);

  return {
    ...set,
    teamAScore: nextA,
    teamBScore: nextB,
    status: winner ? 'completed' : 'live',
    winnerSide: winner,
    startedAt: set.startedAt ?? now,
    completedAt: winner ? now : undefined,
    teamAParticipantIds: Array.from(new Set([...set.teamAParticipantIds, ...set.teamAPairIds.filter(Boolean)])),
    teamBParticipantIds: Array.from(new Set([...set.teamBParticipantIds, ...set.teamBPairIds.filter(Boolean)])),
    events: [...set.events, event],
  };
}

/**
 * Undoes the most recent event in the set's event log and restores scores and active pairs.
 */
export function undoLastEventInSet(set: MatchSet): MatchSet {
  if (set.events.length === 0) return set;

  const remainingEvents = set.events.slice(0, -1);
  const lastRemaining = remainingEvents[remainingEvents.length - 1];

  const restoredA = lastRemaining ? lastRemaining.scoreAfterA : 0;
  const restoredB = lastRemaining ? lastRemaining.scoreAfterB : 0;
  const restoredPairA = lastRemaining ? lastRemaining.teamAPairIds : set.teamAPairIds;
  const restoredPairB = lastRemaining ? lastRemaining.teamBPairIds : set.teamBPairIds;

  const winner = checkSetWinner(restoredA, restoredB, set.targetPoints, set.winByTwo);

  return {
    ...set,
    teamAScore: restoredA,
    teamBScore: restoredB,
    teamAPairIds: [...restoredPairA] as [string, string],
    teamBPairIds: [...restoredPairB] as [string, string],
    status: winner ? 'completed' : 'live',
    winnerSide: winner,
    completedAt: winner ? set.completedAt : undefined,
    events: remainingEvents,
  };
}

/**
 * Applies a manual score correction while keeping an auditable event entry.
 * Works both during live play and when editing a completed match/fixture score.
 */
export function applyManualScoreCorrection(
  set: MatchSet,
  params: {
    newScoreA: number;
    newScoreB: number;
    note?: string;
    forceComplete?: boolean;
  }
): MatchSet {
  const safeA = Math.max(0, Math.floor(params.newScoreA));
  const safeB = Math.max(0, Math.floor(params.newScoreB));
  const now = new Date().toISOString();

  const event: PointEvent = {
    id: generateId('evt'),
    type: 'correction',
    timestamp: now,
    teamAPairIds: [...set.teamAPairIds] as [string, string],
    teamBPairIds: [...set.teamBPairIds] as [string, string],
    scoreAfterA: safeA,
    scoreAfterB: safeB,
    note: params.note || `Manual correction: ${set.teamAScore}-${set.teamBScore} -> ${safeA}-${safeB}`,
  };

  const detectedWinner = checkSetWinner(safeA, safeB, set.targetPoints, set.winByTwo);
  const finalWinner: TeamSide | null =
    detectedWinner ?? (params.forceComplete ? (safeA > safeB ? 'A' : safeB > safeA ? 'B' : null) : null);

  const isCompleted = Boolean(detectedWinner) || Boolean(params.forceComplete);

  return {
    ...set,
    teamAScore: safeA,
    teamBScore: safeB,
    status: isCompleted ? 'completed' : 'live',
    winnerSide: finalWinner,
    startedAt: set.startedAt ?? now,
    completedAt: isCompleted ? (set.completedAt ?? now) : undefined,
    teamAParticipantIds: Array.from(new Set([...set.teamAParticipantIds, ...set.teamAPairIds.filter(Boolean)])),
    teamBParticipantIds: Array.from(new Set([...set.teamBParticipantIds, ...set.teamBPairIds.filter(Boolean)])),
    events: [...set.events, event],
  };
}

/**
 * Updates the active doubles pairs for a set and records a pair_change event if live.
 */
export function updateSetPairs(
  set: MatchSet,
  teamAPairIds: [string, string],
  teamBPairIds: [string, string]
): MatchSet {
  const now = new Date().toISOString();
  const nextParticipantsA = Array.from(new Set([...set.teamAParticipantIds, ...teamAPairIds.filter(Boolean)]));
  const nextParticipantsB = Array.from(new Set([...set.teamBParticipantIds, ...teamBPairIds.filter(Boolean)]));

  const events =
    set.status === 'live'
      ? [
          ...set.events,
          {
            id: generateId('evt'),
            type: 'pair_change' as const,
            timestamp: now,
            teamAPairIds: [...teamAPairIds] as [string, string],
            teamBPairIds: [...teamBPairIds] as [string, string],
            scoreAfterA: set.teamAScore,
            scoreAfterB: set.teamBScore,
            note: 'Updated active doubles pairs',
          },
        ]
      : set.events;

  return {
    ...set,
    teamAPairIds: [...teamAPairIds] as [string, string],
    teamBPairIds: [...teamBPairIds] as [string, string],
    teamAParticipantIds: nextParticipantsA,
    teamBParticipantIds: nextParticipantsB,
    events,
  };
}

/**
 * Resets a set back to 0-0 upcoming/live state cleanly.
 */
export function resetSetScore(set: MatchSet, keepLive = true): MatchSet {
  return {
    ...set,
    teamAScore: 0,
    teamBScore: 0,
    status: keepLive ? 'live' : 'upcoming',
    winnerSide: null,
    startedAt: keepLive ? new Date().toISOString() : undefined,
    completedAt: undefined,
    events: [],
  };
}

/**
 * Computes aggregate fixture totals across all sets.
 */
export function computeAggregateScores(sets: MatchSet[]): {
  aggregateScoreA: number;
  aggregateScoreB: number;
} {
  return sets.reduce(
    (acc, s) => ({
      aggregateScoreA: acc.aggregateScoreA + s.teamAScore,
      aggregateScoreB: acc.aggregateScoreB + s.teamBScore,
    }),
    { aggregateScoreA: 0, aggregateScoreB: 0 }
  );
}
