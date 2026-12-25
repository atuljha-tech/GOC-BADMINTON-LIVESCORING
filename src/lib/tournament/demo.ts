import { Fixture, MatchSet, PointEvent, Team, Tournament } from '@/types';
import { generateId } from '@/lib/utils/id';
import { todayISO as getTodayISO } from '@/lib/utils/format';

function buildTeam(name: string, color: string, logoPreset: Team['logoPreset'], playerNames: string[]): Team {
  return {
    id: generateId('team'),
    name,
    color,
    logoPreset,
    players: playerNames.map((pName, idx) => ({
      id: generateId('plr'),
      name: pName,
      isCaptain: idx === 0,
      isDefaultSubstitute: false,
    })),
  };
}

function buildSimulatedSet(
  setNumber: number,
  teamA: Team,
  teamB: Team,
  pairAIdx: [number, number],
  pairBIdx: [number, number],
  scoreA: number,
  scoreB: number,
  smashPlayerAId: string,
  smashPlayerBId: string
): MatchSet {
  const pairA: [string, string] = [teamA.players[pairAIdx[0]].id, teamA.players[pairAIdx[1]].id];
  const pairB: [string, string] = [teamB.players[pairBIdx[0]].id, teamB.players[pairBIdx[1]].id];
  const events: PointEvent[] = [];
  let curA = 0;
  let curB = 0;
  const now = new Date().toISOString();

  // Interleave realistic events
  while (curA < scoreA || curB < scoreB) {
    if (curA < scoreA && (curB >= scoreB || curA <= curB)) {
      curA += 1;
      events.push({
        id: generateId('evt'),
        type: 'point',
        timestamp: now,
        scoringTeam: 'A',
        shotType: curA % 3 === 0 ? 'smash' : curA % 2 === 0 ? 'drop' : 'net',
        playerId: curA % 2 === 0 ? pairA[0] : smashPlayerAId,
        teamAPairIds: pairA,
        teamBPairIds: pairB,
        scoreAfterA: curA,
        scoreAfterB: curB,
      });
    } else if (curB < scoreB) {
      curB += 1;
      events.push({
        id: generateId('evt'),
        type: 'point',
        timestamp: now,
        scoringTeam: 'B',
        shotType: curB % 3 === 0 ? 'smash' : 'other',
        playerId: curB % 2 === 0 ? pairB[0] : smashPlayerBId,
        teamAPairIds: pairA,
        teamBPairIds: pairB,
        scoreAfterA: curA,
        scoreAfterB: curB,
      });
    }
  }

  return {
    id: generateId('set'),
    setNumber,
    targetPoints: 15,
    winByTwo: false,
    teamAPairIds: pairA,
    teamBPairIds: pairB,
    teamAParticipantIds: [...pairA],
    teamBParticipantIds: [...pairB],
    teamAScore: scoreA,
    teamBScore: scoreB,
    status: 'completed',
    winnerSide: scoreA > scoreB ? 'A' : 'B',
    startedAt: now,
    completedAt: now,
    events,
  };
}

/**
 * Generates an optional realistic 4-team, 6-players-per-team, 3-sets-per-fixture GOC Demo Tournament
 * with 5 completed fixtures and 1 upcoming fixture so users can test live scoring and Finals right away.
 */
export function createDemoTournament(): Tournament {
  const smashers = buildTeam('Court Smashers', '#2638C7', 'lightning', [
    'Aarav Mehta',
    'Rohan Kapoor',
    'Vikram Nair',
    'Kabir Joshi',
    'Devansh Rao',
    'Kunal Verma',
  ]);
  const flyers = buildTeam('Feather Flyers', '#F16C50', 'shuttle', [
    'Ishaan Verma',
    'Siddharth Roy',
    'Arjun Malhotra',
    'Nikhil Menon',
    'Pranav Iyer',
    'Sahil Chopra',
  ]);
  const titans = buildTeam('Drop Titans', '#17182C', 'crown', [
    'Karan Sethi',
    'Aditya Kulkarni',
    'Manav Patel',
    'Yashvardhan Singh',
    'Tushar Jain',
    'Raghav Bansal',
  ]);
  const aces = buildTeam('Net Aces', '#10B981', 'flame', [
    'Rishabh Sharma',
    'Samarth Gupta',
    'Varun Desai',
    'Harshil Shah',
    'Anirudh Bhat',
    'Tanmay Joshi',
  ]);

  const teams = [smashers, flyers, titans, aces];
  const now = new Date().toISOString();

  const makeCompletedFixture = (
    order: number,
    roundLabel: string,
    tA: Team,
    tB: Team,
    s1A: number,
    s1B: number,
    s2A: number,
    s2B: number,
    s3A: number,
    s3B: number
  ): Fixture => {
    const set1 = buildSimulatedSet(1, tA, tB, [0, 1], [0, 1], s1A, s1B, tA.players[0].id, tB.players[0].id);
    const set2 = buildSimulatedSet(2, tA, tB, [2, 3], [2, 3], s2A, s2B, tA.players[2].id, tB.players[2].id);
    const set3 = buildSimulatedSet(3, tA, tB, [4, 5], [4, 5], s3A, s3B, tA.players[4].id, tB.players[4].id);
    const aggA = s1A + s2A + s3A;
    const aggB = s1B + s2B + s3B;
    return {
      id: generateId('fix'),
      order,
      stage: 'league',
      roundLabel,
      teamAId: tA.id,
      teamBId: tB.id,
      status: 'completed',
      sets: [set1, set2, set3],
      aggregateScoreA: aggA,
      aggregateScoreB: aggB,
      winnerTeamId: aggA > aggB ? tA.id : aggB > aggA ? tB.id : null,
      winnerSide: aggA > aggB ? 'A' : aggB > aggA ? 'B' : null,
      isTie: aggA === aggB,
      startedAt: now,
      completedAt: now,
      elapsedSeconds: 1480 + order * 60,
    };
  };

  const fixtures: Fixture[] = [
    makeCompletedFixture(1, 'Round 1', smashers, flyers, 15, 11, 13, 15, 15, 12),
    makeCompletedFixture(2, 'Round 1', titans, aces, 15, 9, 15, 12, 11, 15),
    makeCompletedFixture(3, 'Round 2', smashers, titans, 15, 13, 15, 10, 14, 15),
    makeCompletedFixture(4, 'Round 2', flyers, aces, 15, 14, 12, 15, 15, 10),
    makeCompletedFixture(5, 'Round 3', smashers, aces, 15, 8, 14, 15, 15, 11),
    // 6th fixture left upcoming so the organiser can score it live & unlock Finals!
    {
      id: generateId('fix'),
      order: 6,
      stage: 'league',
      roundLabel: 'Round 3',
      teamAId: flyers.id,
      teamBId: titans.id,
      status: 'upcoming',
      sets: [
        {
          id: generateId('set'),
          setNumber: 1,
          targetPoints: 15,
          winByTwo: false,
          teamAPairIds: [flyers.players[0].id, flyers.players[1].id],
          teamBPairIds: [titans.players[0].id, titans.players[1].id],
          teamAParticipantIds: [],
          teamBParticipantIds: [],
          teamAScore: 0,
          teamBScore: 0,
          status: 'upcoming',
          winnerSide: null,
          events: [],
        },
        {
          id: generateId('set'),
          setNumber: 2,
          targetPoints: 15,
          winByTwo: false,
          teamAPairIds: [flyers.players[2].id, flyers.players[3].id],
          teamBPairIds: [titans.players[2].id, titans.players[3].id],
          teamAParticipantIds: [],
          teamBParticipantIds: [],
          teamAScore: 0,
          teamBScore: 0,
          status: 'upcoming',
          winnerSide: null,
          events: [],
        },
        {
          id: generateId('set'),
          setNumber: 3,
          targetPoints: 15,
          winByTwo: false,
          teamAPairIds: [flyers.players[4].id, flyers.players[5].id],
          teamBPairIds: [titans.players[4].id, titans.players[5].id],
          teamAParticipantIds: [],
          teamBParticipantIds: [],
          teamAScore: 0,
          teamBScore: 0,
          status: 'upcoming',
          winnerSide: null,
          events: [],
        },
      ],
      aggregateScoreA: 0,
      aggregateScoreB: 0,
      winnerTeamId: null,
      winnerSide: null,
      isTie: false,
      elapsedSeconds: 0,
    },
  ];

  return {
    id: generateId('trn'),
    name: 'GOC Premier Smash Cup (Demo)',
    date: getTodayISO(),
    venue: 'GOC Arena Court 1 & 2',
    description:
      'Sample 4-team round-robin tournament with 6 players per team, 3x15 doubles sets, and 5 completed fixtures ready for final round live scoring.',
    format: 'round_robin',
    config: {
      numberOfTeams: 4,
      playersPerTeam: 6,
      setsPerFixture: 3,
      pointsPerSet: 15,
      winByTwo: false,
      finalistsCount: 2,
      finalSetsCount: 3,
      enforceParticipationRule: true,
    },
    teams,
    fixtures,
    finalFixture: null,
    status: 'league',
    createdAt: now,
    updatedAt: now,
  };
}
