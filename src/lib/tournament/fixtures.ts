import { Fixture, Team, TournamentConfig } from '@/types';
import { generateId } from '@/lib/utils/id';
import { computeAggregateScores, createMatchSet } from '@/lib/scoring/engine';

function getDefaultPair(team: Team): [string, string] {
  const p0 = team.players[0]?.id ?? '';
  const p1 = team.players[1]?.id ?? '';
  return [p0, p1];
}

export function createFixtureSets(
  teamA: Team,
  teamB: Team,
  setsCount: number,
  pointsPerSet: number,
  winByTwo: boolean
) {
  return Array.from({ length: setsCount }, (_, idx) =>
    createMatchSet({
      setNumber: idx + 1,
      targetPoints: pointsPerSet,
      winByTwo,
      teamAPairIds: getDefaultPair(teamA),
      teamBPairIds: getDefaultPair(teamB),
      status: 'upcoming',
    })
  );
}

/**
 * Generates a valid Round Robin schedule where every unique team pair meets exactly once.
 * Uses the Berger/circle algorithm; when randomize=true, shuffles team order and match order.
 */
export function generateRoundRobinFixtures(
  teams: Team[],
  config: TournamentConfig,
  randomize = true
): Fixture[] {
  if (teams.length < 2) return [];

  const pool = [...teams];
  if (randomize) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
  }

  const hasBye = pool.length % 2 === 1;
  const slots: Array<Team | null> = hasBye ? [...pool, null] : [...pool];
  const n = slots.length;
  const rounds = n - 1;
  const pairs: Array<{ teamA: Team; teamB: Team; round: number }> = [];

  const rotating = slots.slice(1);
  for (let r = 0; r < rounds; r++) {
    const roundSlots = [slots[0], ...rotating];
    for (let i = 0; i < n / 2; i++) {
      const t1 = roundSlots[i];
      const t2 = roundSlots[n - 1 - i];
      if (t1 && t2) {
        const swap = randomize && Math.random() > 0.5;
        pairs.push({
          teamA: swap ? t2 : t1,
          teamB: swap ? t1 : t2,
          round: r + 1,
        });
      }
    }
    // Rotate clockwise
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  // Verify uniqueness guarantee
  const seen = new Set<string>();
  const uniquePairs = pairs.filter(({ teamA, teamB }) => {
    const key = [teamA.id, teamB.id].sort().join('__');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return uniquePairs.map((pair, idx) => ({
    id: generateId('fix'),
    order: idx + 1,
    stage: 'league',
    roundLabel: `Round ${pair.round}`,
    teamAId: pair.teamA.id,
    teamBId: pair.teamB.id,
    status: 'upcoming',
    sets: createFixtureSets(
      pair.teamA,
      pair.teamB,
      config.setsPerFixture,
      config.pointsPerSet,
      config.winByTwo
    ),
    aggregateScoreA: 0,
    aggregateScoreB: 0,
    winnerTeamId: null,
    winnerSide: null,
    isTie: false,
    elapsedSeconds: 0,
  }));
}

/**
 * Generates initial Knockout Round fixtures (pairing teams sequentially or shuffled).
 */
export function generateKnockoutFixtures(
  teams: Team[],
  config: TournamentConfig,
  randomize = true
): Fixture[] {
  if (teams.length < 2) return [];
  const pool = [...teams];
  if (randomize) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
  }

  const fixtures: Fixture[] = [];
  for (let i = 0; i + 1 < pool.length; i += 2) {
    const teamA = pool[i];
    const teamB = pool[i + 1];
    fixtures.push({
      id: generateId('fix'),
      order: fixtures.length + 1,
      stage: 'knockout',
      roundLabel: pool.length <= 2 ? 'Final' : pool.length <= 4 ? 'Semi-Final' : 'Knockout Round 1',
      teamAId: teamA.id,
      teamBId: teamB.id,
      status: 'upcoming',
      sets: createFixtureSets(
        teamA,
        teamB,
        config.setsPerFixture,
        config.pointsPerSet,
        config.winByTwo
      ),
      aggregateScoreA: 0,
      aggregateScoreB: 0,
      winnerTeamId: null,
      winnerSide: null,
      isTie: false,
      elapsedSeconds: 0,
    });
  }
  return fixtures;
}

export function hasDuplicateFixture(
  fixtures: Fixture[],
  teamAId: string,
  teamBId: string,
  excludeFixtureId?: string
): boolean {
  const targetKey = [teamAId, teamBId].sort().join('__');
  return fixtures.some((f) => {
    if (excludeFixtureId && f.id === excludeFixtureId) return false;
    const key = [f.teamAId, f.teamBId].sort().join('__');
    return key === targetKey;
  });
}

export function recomputeFixtureTotals(fixture: Fixture): Fixture {
  const { aggregateScoreA, aggregateScoreB } = computeAggregateScores(fixture.sets);
  const allSetsCompleted = fixture.sets.length > 0 && fixture.sets.every((s) => s.status === 'completed');

  let winnerSide: 'A' | 'B' | null = null;
  let winnerTeamId: string | null = null;
  let isTie = false;

  if (allSetsCompleted || fixture.status === 'completed') {
    if (aggregateScoreA > aggregateScoreB) {
      winnerSide = 'A';
      winnerTeamId = fixture.teamAId;
    } else if (aggregateScoreB > aggregateScoreA) {
      winnerSide = 'B';
      winnerTeamId = fixture.teamBId;
    } else {
      isTie = true;
    }
  }

  return {
    ...fixture,
    aggregateScoreA,
    aggregateScoreB,
    winnerSide,
    winnerTeamId,
    isTie,
  };
}

export function createFinalFixture(
  teamA: Team,
  teamB: Team,
  config: TournamentConfig
): Fixture {
  return {
    id: generateId('final'),
    order: 999,
    stage: 'final',
    roundLabel: 'Grand Final',
    teamAId: teamA.id,
    teamBId: teamB.id,
    status: 'upcoming',
    sets: createFixtureSets(
      teamA,
      teamB,
      config.finalSetsCount || config.setsPerFixture,
      config.pointsPerSet,
      config.winByTwo
    ),
    aggregateScoreA: 0,
    aggregateScoreB: 0,
    winnerTeamId: null,
    winnerSide: null,
    isTie: false,
    elapsedSeconds: 0,
  };
}
