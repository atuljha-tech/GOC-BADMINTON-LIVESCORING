import { Fixture, TeamStanding, Tournament } from '@/types';

/**
 * Computes head-to-head aggregate points scored among a specific subset of tied team IDs.
 */
function getHeadToHeadPoints(fixtures: Fixture[], teamId: string, tiedTeamIds: Set<string>): number {
  let h2hPoints = 0;
  for (const f of fixtures) {
    if (f.status !== 'completed' || f.stage === 'final') continue;
    if (f.teamAId === teamId && tiedTeamIds.has(f.teamBId)) {
      h2hPoints += f.aggregateScoreA;
    } else if (f.teamBId === teamId && tiedTeamIds.has(f.teamAId)) {
      h2hPoints += f.aggregateScoreB;
    }
  }
  return h2hPoints;
}

/**
 * Calculates the dynamic cumulative-points leaderboard for a tournament.
 * Every point scored in completed league fixtures counts toward the team's total.
 * Tiebreakers:
 * 1. Total points scored (desc)
 * 2. Point difference (desc)
 * 3. Points ratio (desc)
 * 4. Head-to-head aggregate points among tied teams (desc)
 * 5. Organiser manualTiebreakOrder
 */
export function calculateTournamentStandings(tournament: Tournament): TeamStanding[] {
  const completedLeagueFixtures = tournament.fixtures.filter(
    (f) => f.status === 'completed' && f.stage !== 'final'
  );

  const rawMap = new Map<
    string,
    {
      played: number;
      won: number;
      lost: number;
      tied: number;
      pointsScored: number;
      pointsConceded: number;
    }
  >();

  for (const team of tournament.teams) {
    rawMap.set(team.id, {
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      pointsScored: 0,
      pointsConceded: 0,
    });
  }

  for (const f of completedLeagueFixtures) {
    const statA = rawMap.get(f.teamAId);
    const statB = rawMap.get(f.teamBId);
    if (!statA || !statB) continue;

    statA.played += 1;
    statB.played += 1;

    statA.pointsScored += f.aggregateScoreA;
    statA.pointsConceded += f.aggregateScoreB;

    statB.pointsScored += f.aggregateScoreB;
    statB.pointsConceded += f.aggregateScoreA;

    if (f.aggregateScoreA > f.aggregateScoreB) {
      statA.won += 1;
      statB.lost += 1;
    } else if (f.aggregateScoreB > f.aggregateScoreA) {
      statB.won += 1;
      statA.lost += 1;
    } else {
      statA.tied += 1;
      statB.tied += 1;
    }
  }

  const baseStandings: TeamStanding[] = tournament.teams.map((team) => {
    const raw = rawMap.get(team.id)!;
    const pointDifference = raw.pointsScored - raw.pointsConceded;
    const pointsRatio =
      raw.pointsConceded === 0
        ? raw.pointsScored > 0
          ? Number.POSITIVE_INFINITY
          : 0
        : raw.pointsScored / raw.pointsConceded;

    return {
      position: 0,
      team,
      played: raw.played,
      won: raw.won,
      lost: raw.lost,
      tied: raw.tied,
      pointsScored: raw.pointsScored,
      pointsConceded: raw.pointsConceded,
      pointDifference,
      pointsRatio,
      qualifiedForFinal: false,
      tiedOnAllStats: false,
    };
  });

  // Group teams that share exact pointsScored + pointDifference + pointsRatio to run H2H
  const manualOrder = tournament.manualTiebreakOrder ?? [];

  const sorted = [...baseStandings].sort((a, b) => {
    if (b.pointsScored !== a.pointsScored) {
      return b.pointsScored - a.pointsScored;
    }
    if (b.pointDifference !== a.pointDifference) {
      return b.pointDifference - a.pointDifference;
    }
    if (b.pointsRatio !== a.pointsRatio) {
      if (!Number.isFinite(b.pointsRatio) && Number.isFinite(a.pointsRatio)) return 1;
      if (!Number.isFinite(a.pointsRatio) && Number.isFinite(b.pointsRatio)) return -1;
      return b.pointsRatio - a.pointsRatio;
    }

    // 4. Head-to-head among all teams tied on primary 3 metrics
    const tiedGroup = new Set(
      baseStandings
        .filter(
          (s) =>
            s.pointsScored === a.pointsScored &&
            s.pointDifference === a.pointDifference &&
            s.pointsRatio === a.pointsRatio
        )
        .map((s) => s.team.id)
    );
    const h2hA = getHeadToHeadPoints(completedLeagueFixtures, a.team.id, tiedGroup);
    const h2hB = getHeadToHeadPoints(completedLeagueFixtures, b.team.id, tiedGroup);
    if (h2hB !== h2hA) {
      return h2hB - h2hA;
    }

    // 5. Organiser tiebreak
    const idxA = manualOrder.indexOf(a.team.id);
    const idxB = manualOrder.indexOf(b.team.id);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;

    return a.team.name.localeCompare(b.team.name);
  });

  // Detect any remaining statistical deadlocks (when teams have played > 0 matches)
  const finalistsCount = tournament.config.finalistsCount || 2;
  return sorted.map((row, idx) => {
    const prev = idx > 0 ? sorted[idx - 1] : null;
    const next = idx < sorted.length - 1 ? sorted[idx + 1] : null;

    const isStatEqual = (x: TeamStanding | null, y: TeamStanding) => {
      if (!x || x.played === 0 || y.played === 0) return false;
      const group = new Set([x.team.id, y.team.id]);
      const h2hX = getHeadToHeadPoints(completedLeagueFixtures, x.team.id, group);
      const h2hY = getHeadToHeadPoints(completedLeagueFixtures, y.team.id, group);
      return (
        x.pointsScored === y.pointsScored &&
        x.pointDifference === y.pointDifference &&
        x.pointsRatio === y.pointsRatio &&
        h2hX === h2hY
      );
    };

    return {
      ...row,
      position: idx + 1,
      qualifiedForFinal: idx < finalistsCount && sorted.some((s) => s.played > 0),
      tiedOnAllStats: isStatEqual(prev, row) || isStatEqual(next, row),
    };
  });
}
