import { DoublesPairStats, Tournament } from '@/types';
import { getCanonicalPairIds, getCanonicalPairKey } from '@/lib/utils/id';

interface MutablePair {
  pairKey: string;
  player1Id: string;
  player2Id: string;
  player1Name: string;
  player2Name: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamLogoPreset?: Tournament['teams'][number]['logoPreset'];
  teamLogoDataUrl?: string;
  fixtureIds: Set<string>;
  setsPlayed: number;
  setsWon: number;
  setsLost: number;
  pointsScored: number;
  pointsConceded: number;
}

/**
 * Calculates Best Doubles Pair statistics strictly per unique two-player combination (player1Id + player2Id).
 * Never merges different player combinations together.
 */
export function calculateTournamentPairStats(tournament: Tournament): DoublesPairStats[] {
  const pairMap = new Map<string, MutablePair>();
  const teamMap = new Map(tournament.teams.map((t) => [t.id, t]));

  const allFixtures = [
    ...tournament.fixtures,
    ...(tournament.finalFixture ? [tournament.finalFixture] : []),
  ];

  for (const fixture of allFixtures) {
    if (fixture.status === 'upcoming') continue;
    const teamA = teamMap.get(fixture.teamAId);
    const teamB = teamMap.get(fixture.teamBId);
    if (!teamA || !teamB) continue;

    for (const set of fixture.sets) {
      if (set.status === 'upcoming') continue;

      const processSide = (
        team: typeof teamA,
        pairIds: [string, string],
        scored: number,
        conceded: number,
        side: 'A' | 'B'
      ) => {
        if (!pairIds[0] || !pairIds[1] || pairIds[0] === pairIds[1]) return;
        const [p1Id, p2Id] = getCanonicalPairIds(pairIds[0], pairIds[1]);
        const pairKey = `${team.id}::${getCanonicalPairKey(p1Id, p2Id)}`;

        const p1 = team.players.find((p) => p.id === p1Id);
        const p2 = team.players.find((p) => p.id === p2Id);
        if (!p1 || !p2) return;

        let entry = pairMap.get(pairKey);
        if (!entry) {
          entry = {
            pairKey,
            player1Id: p1.id,
            player2Id: p2.id,
            player1Name: p1.name,
            player2Name: p2.name,
            teamId: team.id,
            teamName: team.name,
            teamColor: team.color,
            teamLogoPreset: team.logoPreset,
            teamLogoDataUrl: team.logoDataUrl,
            fixtureIds: new Set<string>(),
            setsPlayed: 0,
            setsWon: 0,
            setsLost: 0,
            pointsScored: 0,
            pointsConceded: 0,
          };
          pairMap.set(pairKey, entry);
        }

        entry.fixtureIds.add(fixture.id);
        entry.setsPlayed += 1;
        entry.pointsScored += scored;
        entry.pointsConceded += conceded;

        if (set.status === 'completed' && set.winnerSide) {
          if (set.winnerSide === side) entry.setsWon += 1;
          else entry.setsLost += 1;
        }
      };

      processSide(teamA, set.teamAPairIds, set.teamAScore, set.teamBScore, 'A');
      processSide(teamB, set.teamBPairIds, set.teamBScore, set.teamAScore, 'B');
    }
  }

  return Array.from(pairMap.values())
    .map((entry) => {
      const finishedSets = entry.setsWon + entry.setsLost;
      const winningPercentage = finishedSets > 0 ? (entry.setsWon / finishedSets) * 100 : 0;
      return {
        pairKey: entry.pairKey,
        player1Id: entry.player1Id,
        player2Id: entry.player2Id,
        player1Name: entry.player1Name,
        player2Name: entry.player2Name,
        teamId: entry.teamId,
        teamName: entry.teamName,
        teamColor: entry.teamColor,
        teamLogoPreset: entry.teamLogoPreset,
        teamLogoDataUrl: entry.teamLogoDataUrl,
        matchesPlayed: entry.fixtureIds.size,
        setsPlayed: entry.setsPlayed,
        setsWon: entry.setsWon,
        setsLost: entry.setsLost,
        pointsScored: entry.pointsScored,
        pointsConceded: entry.pointsConceded,
        pointDifference: entry.pointsScored - entry.pointsConceded,
        winningPercentage,
      };
    })
    .sort((a, b) => {
      if (b.winningPercentage !== a.winningPercentage) {
        return b.winningPercentage - a.winningPercentage;
      }
      if (b.matchesPlayed !== a.matchesPlayed) {
        return b.matchesPlayed - a.matchesPlayed;
      }
      return b.pointDifference - a.pointDifference;
    });
}
