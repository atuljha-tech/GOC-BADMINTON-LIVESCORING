import {
  DoublesPairStats,
  Fixture,
  IndividualMatch,
  PlayerStats,
  TeamStanding,
  Tournament,
} from '@/types';

export type InsightContextType =
  | 'individual_match'
  | 'tournament_overview'
  | 'live_scoring'
  | 'standings'
  | 'player_leaderboard';

export function buildIndividualMatchSummary(match: IndividualMatch) {
  const playerMap = new Map<string, string>([
    ...match.teamA.players.map((p) => [p.id, p.name] as const),
    ...match.teamB.players.map((p) => [p.id, p.name] as const),
  ]);

  const shotBreakdown = { A: { smash: 0, drop: 0, net: 0, oppErr: 0 }, B: { smash: 0, drop: 0, net: 0, oppErr: 0 } };
  for (const evt of match.set.events) {
    if (evt.type !== 'point' || !evt.scoringTeam) continue;
    const bucket = shotBreakdown[evt.scoringTeam];
    if (evt.shotType === 'smash') bucket.smash += 1;
    else if (evt.shotType === 'drop') bucket.drop += 1;
    else if (evt.shotType === 'net') bucket.net += 1;
    else if (evt.shotType === 'opponent_error') bucket.oppErr += 1;
  }

  return {
    matchName: match.name,
    status: match.status,
    targetPoints: match.targetPoints,
    winByTwo: match.winByTwo,
    teamA: {
      name: match.teamA.name,
      score: match.set.teamAScore,
      activePair: match.set.teamAPairIds.map((id) => playerMap.get(id) ?? 'Unknown'),
      shots: shotBreakdown.A,
    },
    teamB: {
      name: match.teamB.name,
      score: match.set.teamBScore,
      activePair: match.set.teamBPairIds.map((id) => playerMap.get(id) ?? 'Unknown'),
      shots: shotBreakdown.B,
    },
    totalEvents: match.set.events.length,
    elapsedSeconds: match.elapsedSeconds,
    winnerSide: match.winnerSide,
  };
}

export function buildTournamentOverviewSummary(
  tournament: Tournament,
  standings: TeamStanding[],
  playerStats: PlayerStats[],
  pairStats: DoublesPairStats[]
) {
  const completedFixtures = tournament.fixtures.filter((f) => f.status === 'completed').length;
  return {
    tournamentName: tournament.name,
    format: tournament.format,
    status: tournament.status,
    teamsCount: tournament.teams.length,
    completedFixtures,
    totalFixtures: tournament.fixtures.length,
    pointsPerSet: tournament.config.pointsPerSet,
    setsPerFixture: tournament.config.setsPerFixture,
    standings: standings.map((s) => ({
      pos: s.position,
      team: s.team.name,
      played: s.played,
      won: s.won,
      pointsScored: s.pointsScored,
      pointsConceded: s.pointsConceded,
      diff: s.pointDifference,
      qualified: s.qualifiedForFinal,
    })),
    topSmasher: playerStats[0]
      ? {
          name: playerStats[0].playerName,
          team: playerStats[0].teamName,
          smashes: playerStats[0].smashWinners,
        }
      : null,
    topPair: pairStats[0]
      ? {
          pair: `${pairStats[0].player1Name} & ${pairStats[0].player2Name}`,
          team: pairStats[0].teamName,
          winPct: Math.round(pairStats[0].winningPercentage),
          setsPlayed: pairStats[0].setsPlayed,
        }
      : null,
  };
}

export function buildLiveFixtureSummary(
  tournament: Tournament,
  fixture: Fixture
) {
  const teamA = tournament.teams.find((t) => t.id === fixture.teamAId);
  const teamB = tournament.teams.find((t) => t.id === fixture.teamBId);
  const playerMap = new Map<string, string>([
    ...(teamA?.players ?? []).map((p) => [p.id, p.name] as const),
    ...(teamB?.players ?? []).map((p) => [p.id, p.name] as const),
  ]);

  return {
    tournamentName: tournament.name,
    stage: fixture.stage,
    roundLabel: fixture.roundLabel,
    status: fixture.status,
    teamA: teamA?.name ?? 'Team A',
    teamB: teamB?.name ?? 'Team B',
    aggregateScoreA: fixture.aggregateScoreA,
    aggregateScoreB: fixture.aggregateScoreB,
    sets: fixture.sets.map((s) => ({
      setNumber: s.setNumber,
      status: s.status,
      scoreA: s.teamAScore,
      scoreB: s.teamBScore,
      target: s.targetPoints,
      pairA: s.teamAPairIds.map((id) => playerMap.get(id) ?? 'TBD'),
      pairB: s.teamBPairIds.map((id) => playerMap.get(id) ?? 'TBD'),
    })),
  };
}

export function buildPlayerLeaderboardSummary(
  tournamentName: string,
  playerStats: PlayerStats[],
  pairStats: DoublesPairStats[]
) {
  return {
    tournamentName,
    topPlayers: playerStats.slice(0, 8).map((p) => ({
      name: p.playerName,
      team: p.teamName,
      smashes: p.smashWinners,
      ptsWon: p.totalPointsWon,
      drops: p.dropWinners,
      nets: p.netWinners,
      setsWon: p.setsWon,
      setsLost: p.setsLost,
      participationPct: Math.round(p.participationPercentage),
    })),
    topPairs: pairStats.slice(0, 5).map((pr) => ({
      pair: `${pr.player1Name} & ${pr.player2Name}`,
      team: pr.teamName,
      winPct: Math.round(pr.winningPercentage),
      setsWon: pr.setsWon,
      setsLost: pr.setsLost,
      diff: pr.pointDifference,
    })),
  };
}
