import { IndividualMatch, MatchSet, PlayerStats, Team, Tournament } from '@/types';

interface MutablePlayerStat {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamLogoPreset?: Team['logoPreset'];
  teamLogoDataUrl?: string;
  isCaptain?: boolean;
  totalPointsWon: number;
  smashWinners: number;
  dropWinners: number;
  netWinners: number;
  fixtureIds: Set<string>;
  setsPlayed: number;
  setsWon: number;
  setsLost: number;
  teamTotalFixtures: number;
}

function accumulateSetForPlayers(
  map: Map<string, MutablePlayerStat>,
  set: MatchSet,
  teamA: Team,
  teamB: Team,
  matchId: string
) {
  if (set.status === 'upcoming') return;

  const teamAParticipants = new Set([...set.teamAParticipantIds, ...set.teamAPairIds].filter(Boolean));
  const teamBParticipants = new Set([...set.teamBParticipantIds, ...set.teamBPairIds].filter(Boolean));

  const recordTeamSide = (participants: Set<string>, team: Team, side: 'A' | 'B') => {
    participants.forEach((pid) => {
      const key = `${team.id}__${pid}`;
      const stat = map.get(key);
      if (!stat) return;
      stat.fixtureIds.add(matchId);
      stat.setsPlayed += 1;
      if (set.status === 'completed' && set.winnerSide) {
        if (set.winnerSide === side) stat.setsWon += 1;
        else stat.setsLost += 1;
      }
    });
  };

  recordTeamSide(teamAParticipants, teamA, 'A');
  recordTeamSide(teamBParticipants, teamB, 'B');

  for (const evt of set.events) {
    if (evt.type !== 'point' || !evt.playerId) continue;
    const team = evt.scoringTeam === 'A' ? teamA : teamB;
    const key = `${team.id}__${evt.playerId}`;
    const stat = map.get(key);
    if (!stat) continue;
    stat.totalPointsWon += 1;
    if (evt.shotType === 'smash') stat.smashWinners += 1;
    else if (evt.shotType === 'drop') stat.dropWinners += 1;
    else if (evt.shotType === 'net') stat.netWinners += 1;
  }
}

export function calculateTournamentPlayerStats(tournament: Tournament): PlayerStats[] {
  const map = new Map<string, MutablePlayerStat>();
  const teamMap = new Map(tournament.teams.map((t) => [t.id, t]));

  // Count active/completed fixtures per team for participation %
  const allFixtures = [
    ...tournament.fixtures,
    ...(tournament.finalFixture ? [tournament.finalFixture] : []),
  ];
  const playedFixturesCountByTeam = new Map<string, number>();
  for (const f of allFixtures) {
    if (f.status === 'upcoming') continue;
    playedFixturesCountByTeam.set(f.teamAId, (playedFixturesCountByTeam.get(f.teamAId) ?? 0) + 1);
    playedFixturesCountByTeam.set(f.teamBId, (playedFixturesCountByTeam.get(f.teamBId) ?? 0) + 1);
  }

  for (const team of tournament.teams) {
    for (const player of team.players) {
      map.set(`${team.id}__${player.id}`, {
        playerId: player.id,
        playerName: player.name,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
        teamLogoPreset: team.logoPreset,
        teamLogoDataUrl: team.logoDataUrl,
        isCaptain: player.isCaptain,
        totalPointsWon: 0,
        smashWinners: 0,
        dropWinners: 0,
        netWinners: 0,
        fixtureIds: new Set<string>(),
        setsPlayed: 0,
        setsWon: 0,
        setsLost: 0,
        teamTotalFixtures: playedFixturesCountByTeam.get(team.id) ?? 0,
      });
    }
  }

  for (const f of allFixtures) {
    if (f.status === 'upcoming') continue;
    const teamA = teamMap.get(f.teamAId);
    const teamB = teamMap.get(f.teamBId);
    if (!teamA || !teamB) continue;
    for (const set of f.sets) {
      accumulateSetForPlayers(map, set, teamA, teamB, f.id);
    }
  }

  return Array.from(map.values())
    .map((s) => ({
      playerId: s.playerId,
      playerName: s.playerName,
      teamId: s.teamId,
      teamName: s.teamName,
      teamColor: s.teamColor,
      teamLogoPreset: s.teamLogoPreset,
      teamLogoDataUrl: s.teamLogoDataUrl,
      isCaptain: s.isCaptain,
      totalPointsWon: s.totalPointsWon,
      smashWinners: s.smashWinners,
      dropWinners: s.dropWinners,
      netWinners: s.netWinners,
      matchesPlayed: s.fixtureIds.size,
      setsPlayed: s.setsPlayed,
      setsWon: s.setsWon,
      setsLost: s.setsLost,
      participationPercentage:
        s.teamTotalFixtures > 0 ? (s.fixtureIds.size / s.teamTotalFixtures) * 100 : 0,
    }))
    .sort((a, b) => {
      if (b.smashWinners !== a.smashWinners) return b.smashWinners - a.smashWinners;
      if (b.totalPointsWon !== a.totalPointsWon) return b.totalPointsWon - a.totalPointsWon;
      return b.setsWon - a.setsWon;
    });
}

export function calculateIndividualMatchPlayerStats(match: IndividualMatch): PlayerStats[] {
  const map = new Map<string, MutablePlayerStat>();
  for (const team of [match.teamA, match.teamB]) {
    for (const player of team.players) {
      map.set(`${team.id}__${player.id}`, {
        playerId: player.id,
        playerName: player.name,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
        teamLogoPreset: team.logoPreset,
        teamLogoDataUrl: team.logoDataUrl,
        isCaptain: player.isCaptain,
        totalPointsWon: 0,
        smashWinners: 0,
        dropWinners: 0,
        netWinners: 0,
        fixtureIds: new Set<string>(),
        setsPlayed: 0,
        setsWon: 0,
        setsLost: 0,
        teamTotalFixtures: match.status === 'upcoming' ? 0 : 1,
      });
    }
  }

  accumulateSetForPlayers(map, match.set, match.teamA, match.teamB, match.id);

  return Array.from(map.values()).map((s) => ({
    playerId: s.playerId,
    playerName: s.playerName,
    teamId: s.teamId,
    teamName: s.teamName,
    teamColor: s.teamColor,
    isCaptain: s.isCaptain,
    totalPointsWon: s.totalPointsWon,
    smashWinners: s.smashWinners,
    dropWinners: s.dropWinners,
    netWinners: s.netWinners,
    matchesPlayed: s.fixtureIds.size,
    setsPlayed: s.setsPlayed,
    setsWon: s.setsWon,
    setsLost: s.setsLost,
    participationPercentage: s.teamTotalFixtures > 0 ? (s.fixtureIds.size / s.teamTotalFixtures) * 100 : 0,
  }));
}
