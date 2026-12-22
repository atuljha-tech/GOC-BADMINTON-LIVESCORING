import { Fixture, Player, Team } from '@/types';

export interface PlayerParticipationStatus {
  player: Player;
  setsPlayed: number[];
  participated: boolean;
}

export interface TeamParticipationSummary {
  teamId: string;
  teamName: string;
  players: PlayerParticipationStatus[];
  missingPlayers: Player[];
  allParticipated: boolean;
}

export interface FixtureParticipationReport {
  teamA: TeamParticipationSummary;
  teamB: TeamParticipationSummary;
  allFulfilled: boolean;
}

function getTeamSummary(fixture: Fixture, team: Team, side: 'A' | 'B'): TeamParticipationSummary {
  const playersStatus: PlayerParticipationStatus[] = team.players.map((player) => {
    const setsPlayed: number[] = [];
    for (const set of fixture.sets) {
      // Count players who participated in live/completed sets (or currently assigned if set is active/completed)
      if (set.status === 'upcoming') continue;
      const recorded = side === 'A' ? set.teamAParticipantIds : set.teamBParticipantIds;
      const active = side === 'A' ? set.teamAPairIds : set.teamBPairIds;
      const setParticipants = new Set([...recorded, ...active]);
      if (setParticipants.has(player.id)) {
        setsPlayed.push(set.setNumber);
      }
    }
    return {
      player,
      setsPlayed,
      participated: setsPlayed.length > 0,
    };
  });

  const missingPlayers = playersStatus.filter((p) => !p.participated).map((p) => p.player);

  return {
    teamId: team.id,
    teamName: team.name,
    players: playersStatus,
    missingPlayers,
    allParticipated: missingPlayers.length === 0,
  };
}

export function evaluateFixtureParticipation(
  fixture: Fixture,
  teamA: Team,
  teamB: Team
): FixtureParticipationReport {
  const summaryA = getTeamSummary(fixture, teamA, 'A');
  const summaryB = getTeamSummary(fixture, teamB, 'B');
  return {
    teamA: summaryA,
    teamB: summaryB,
    allFulfilled: summaryA.allParticipated && summaryB.allParticipated,
  };
}

/**
 * Suggests a 2-player doubles pair for Set 2 that prioritizes players who did not play Set 1.
 */
export function suggestNextSetPair(
  team: Team,
  priorSets: Fixture['sets'],
  side: 'A' | 'B'
): [string, string] {
  const playedIds = new Set<string>();
  for (const s of priorSets) {
    if (s.status === 'upcoming') continue;
    const ids = side === 'A' ? [...s.teamAParticipantIds, ...s.teamAPairIds] : [...s.teamBParticipantIds, ...s.teamBPairIds];
    ids.forEach((id) => playedIds.add(id));
  }

  const unplayed = team.players.filter((p) => !playedIds.has(p.id));
  const played = team.players.filter((p) => playedIds.has(p.id));
  const ordered = [...unplayed, ...played];

  if (ordered.length >= 2) {
    return [ordered[0].id, ordered[1].id];
  }
  return [team.players[0]?.id ?? '', team.players[1]?.id ?? ''];
}
