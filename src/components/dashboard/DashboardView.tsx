'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useGocData } from '@/lib/storage/context';
import { calculateTournamentStandings } from '@/lib/tournament/standings';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ShuttlecockSvg, TeamAvatar } from '@/components/ui/ShuttleIcon';
import { formatDate } from '@/lib/utils/format';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Flame,
  MapPin,
  Plus,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';

export function DashboardView() {
  const router = useRouter();
  const {
    isHydrated,
    tournaments,
    individualMatches,
    loadDemoTournament,
    deleteTournament,
    deleteIndividualMatch,
  } = useGocData();

  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'match' | 'tournament';
    id: string;
    name: string;
  } | null>(null);

  const stats = useMemo(() => {
    const activeTournaments = tournaments.filter((t) => t.status !== 'completed');
    const liveIndividual = individualMatches.filter((m) => m.status === 'live');
    const liveFixtures = tournaments.flatMap((t) => {
      const teamMap = new Map(t.teams.map((tm) => [tm.id, tm]));
      const all = [...t.fixtures, ...(t.finalFixture ? [t.finalFixture] : [])];
      return all
        .filter((f) => f.status === 'live')
        .map((f) => ({
          tournament: t,
          fixture: f,
          teamA: teamMap.get(f.teamAId),
          teamB: teamMap.get(f.teamBId),
        }));
    });

    const completedIndividual = individualMatches.filter((m) => m.status === 'completed');
    const completedFixtures = tournaments.flatMap((t) => {
      const teamMap = new Map(t.teams.map((tm) => [tm.id, tm]));
      const all = [...t.fixtures, ...(t.finalFixture ? [t.finalFixture] : [])];
      return all
        .filter((f) => f.status === 'completed')
        .map((f) => ({
          tournament: t,
          fixture: f,
          teamA: teamMap.get(f.teamAId),
          teamB: teamMap.get(f.teamBId),
        }));
    });

    const totalPointsInTournaments = tournaments.reduce(
      (sum, t) =>
        sum +
        t.fixtures.reduce((fs, f) => fs + f.aggregateScoreA + f.aggregateScoreB, 0) +
        (t.finalFixture ? t.finalFixture.aggregateScoreA + t.finalFixture.aggregateScoreB : 0),
      0
    );

    const totalPointsInMatches = individualMatches.reduce(
      (sum, m) => sum + m.set.teamAScore + m.set.teamBScore,
      0
    );

    return {
      activeTournaments,
      liveIndividual,
      liveFixtures,
      completedIndividual,
      completedFixtures,
      totalLiveCount: liveIndividual.length + liveFixtures.length,
      totalCompletedCount: completedIndividual.length + completedFixtures.length,
      totalPoints: totalPointsInTournaments + totalPointsInMatches,
    };
  }, [tournaments, individualMatches]);

  const handleLoadDemo = async () => {
    const demo = await loadDemoTournament();
    router.push(`/tournaments/${demo.id}`);
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[32px] bg-[#2638C7] text-white court-grid-bg p-6 sm:p-10 shadow-xl shadow-[#2638C7]/20">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="lime">
                <Zap className="w-3.5 h-3.5" />
                GOC SPORTS COURTSIDE ENGINE
              </Badge>
              {stats.totalLiveCount > 0 && (
                <Badge variant="live">{stats.totalLiveCount} LIVE ON COURT</Badge>
              )}
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-extrabold uppercase leading-[0.95] tracking-tight">
              Every point tells a story.
            </h1>

            <p className="max-w-2xl text-base sm:text-lg text-white/85 font-medium leading-relaxed">
              Create matches, organise tournaments, track every smash and crown your champions.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/matches?new=1">
                <Button variant="lime" size="lg">
                  <Swords className="w-5 h-5" />
                  <span>Start Quick Match</span>
                </Button>
              </Link>
              <Link href="/tournaments?new=1">
                <Button variant="coral" size="lg">
                  <Trophy className="w-5 h-5" />
                  <span>Create Tournament</span>
                </Button>
              </Link>
              {isHydrated && tournaments.length === 0 && (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleLoadDemo}
                  className="bg-white/10 text-white border-white/30 hover:bg-white hover:text-[#17182C]"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Load Demo Tournament</span>
                </Button>
              )}
            </div>
          </div>

          {/* Decorative Neo-Bubble Court Graphic */}
          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[290px] rounded-[28px] bg-[#17182C] p-5 border-2 border-white/15 shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#C9F34B]">
                  Live Format Preview
                </span>
                <div className="w-9 h-9 rounded-full bg-[#C9F34B] flex items-center justify-center animate-float-slow">
                  <ShuttlecockSvg className="w-5 h-5" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mb-3">
                <div className="rounded-2xl bg-white/10 p-3 text-center">
                  <div className="text-[10px] font-bold uppercase text-white/65">Set Target</div>
                  <div className="font-display text-3xl font-extrabold text-[#C9F34B]">15</div>
                </div>
                <div className="rounded-2xl bg-white/10 p-3 text-center">
                  <div className="text-[10px] font-bold uppercase text-white/65">League Sets</div>
                  <div className="font-display text-3xl font-extrabold text-white">2x</div>
                </div>
              </div>
              <div className="rounded-2xl bg-[#E6E1F6] text-[#17182C] p-3 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-[#2638C7]">
                    Ranking Mode
                  </div>
                  <div className="text-xs font-extrabold">Cumulative Points</div>
                </div>
                <span className="rounded-full bg-[#17182C] text-[#C9F34B] px-2.5 py-1 text-[10px] font-extrabold">
                  TOP 2 FINAL
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two Prominent Action Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* CARD 1: QUICK MATCH */}
        <Card interactive className="flex flex-col justify-between p-6 sm:p-7 border-2 border-[#2638C7]/15">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E6E1F6] text-[#2638C7] flex items-center justify-center">
                <Swords className="w-6 h-6" />
              </div>
              <Badge variant="blue">CARD 1 • INDIVIDUAL</Badge>
            </div>
            <h2 className="font-display text-3xl font-extrabold uppercase text-[#17182C]">
              Quick Match
            </h2>
            <p className="mt-2 text-sm text-[#17182C]/70 leading-relaxed">
              Launch a standalone doubles badminton match in seconds. Set up two teams, pick active
              doubles pairs, and score every rally live courtside.
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-2 text-xs font-semibold text-[#17182C]/80">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#2638C7] shrink-0" />
                <span>Add two teams & players</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#2638C7] shrink-0" />
                <span>Select doubles pairs</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#2638C7] shrink-0" />
                <span>Live undo & shot tagging</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#2638C7] shrink-0" />
                <span>Instant match summary</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-[#17182C]/10 flex items-center justify-between gap-3">
            <Link href="/matches?new=1" className="w-full">
              <Button variant="primary" size="lg" fullWidth>
                <Plus className="w-4 h-4" />
                <span>Start Individual Match</span>
                <ArrowRight className="w-4 h-4 ml-auto" />
              </Button>
            </Link>
          </div>
        </Card>

        {/* CARD 2: CREATE TOURNAMENT */}
        <Card interactive className="flex flex-col justify-between p-6 sm:p-7 border-2 border-[#F16C50]/20">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-[#F16C50]/15 text-[#F16C50] flex items-center justify-center">
                <Trophy className="w-6 h-6" />
              </div>
              <Badge variant="coral">CARD 2 • LEAGUE & FINALS</Badge>
            </div>
            <h2 className="font-display text-3xl font-extrabold uppercase text-[#17182C]">
              Create Tournament
            </h2>
            <p className="mt-2 text-sm text-[#17182C]/70 leading-relaxed">
              Run a complete GOC badminton league with 5-player squads, 2-set doubles fixtures,
              automatic participation rules, and cumulative points leaderboards.
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-2 text-xs font-semibold text-[#17182C]/80">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0" />
                <span>Round-robin & custom</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0" />
                <span>5-player participation check</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0" />
                <span>Cumulative points table</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0" />
                <span>Best Smasher & Pair ranks</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-[#17182C]/10 flex items-center justify-between gap-3">
            <Link href="/tournaments?new=1" className="w-full">
              <Button variant="coral" size="lg" fullWidth>
                <Trophy className="w-4 h-4" />
                <span>Launch Tournament Wizard</span>
                <ArrowRight className="w-4 h-4 ml-auto" />
              </Button>
            </Link>
          </div>
        </Card>
      </section>

      {/* Quick Tournament Statistics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card tone="lavender" className="p-4 sm:p-5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#17182C]/65">
            Active Tournaments
          </div>
          <div className="mt-1 font-display text-4xl font-extrabold text-[#2638C7] tabular-nums">
            {isHydrated ? stats.activeTournaments.length : '—'}
          </div>
        </Card>
        <Card tone="lime" className="p-4 sm:p-5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#17182C]/70">
            Live Matches Now
          </div>
          <div className="mt-1 font-display text-4xl font-extrabold text-[#17182C] tabular-nums">
            {isHydrated ? stats.totalLiveCount : '—'}
          </div>
        </Card>
        <Card className="p-4 sm:p-5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#17182C]/60">
            Completed Matches
          </div>
          <div className="mt-1 font-display text-4xl font-extrabold text-[#17182C] tabular-nums">
            {isHydrated ? stats.totalCompletedCount : '—'}
          </div>
        </Card>
        <Card tone="navy" className="p-4 sm:p-5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-white/65">
            Total Points Tracked
          </div>
          <div className="mt-1 font-display text-4xl font-extrabold text-[#C9F34B] tabular-nums">
            {isHydrated ? stats.totalPoints : '—'}
          </div>
        </Card>
      </section>

      {/* Live Matches Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#F16C50]" />
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">
              Live Matches
            </h2>
          </div>
          <Link href="/matches" className="text-xs font-bold text-[#2638C7] hover:underline">
            View all matches →
          </Link>
        </div>

        {!isHydrated ? (
          <Card className="h-28 animate-pulse bg-white/60" />
        ) : stats.totalLiveCount === 0 ? (
          <Card className="p-5 bg-white/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-bold text-sm text-[#17182C]">No live matches on court right now.</p>
              <p className="text-xs text-[#17182C]/65 mt-0.5">
                Start a Quick Match or open a tournament fixture to begin live scoring.
              </p>
            </div>
            <Link href="/matches?new=1">
              <Button variant="lime" size="sm">
                <Plus className="w-4 h-4" />
                <span>Start Match</span>
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stats.liveIndividual.map((m) => (
              <Card key={m.id} interactive className="p-5 border-2 border-[#C9F34B]">
                <div className="flex items-center justify-between mb-3">
                  <Badge variant="live">LIVE INDIVIDUAL</Badge>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#17182C]/60">
                      Target {m.targetPoints}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ kind: 'match', id: m.id, name: m.name })
                      }
                      aria-label={`Delete ${m.name}`}
                      className="w-7 h-7 rounded-full hover:bg-red-50 text-[#17182C]/45 hover:text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamAvatar team={m.teamA} size="sm" />
                    <span className="font-bold truncate">{m.teamA.name}</span>
                  </div>
                  <div className="rounded-xl bg-[#C9F34B] px-3 py-1 font-display text-2xl font-extrabold tabular-nums">
                    {m.set.teamAScore} - {m.set.teamBScore}
                  </div>
                  <div className="flex items-center gap-2.5 min-w-0 justify-end">
                    <span className="font-bold truncate">{m.teamB.name}</span>
                    <TeamAvatar team={m.teamB} size="sm" />
                  </div>
                </div>
                <div className="mt-4">
                  <Link href={`/matches/${m.id}`}>
                    <Button variant="primary" size="sm" fullWidth>
                      <span>Resume Live Scoring</span>
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}

            {stats.liveFixtures.map(({ tournament, fixture, teamA, teamB }) => (
              <Card key={fixture.id} interactive className="p-5 border-2 border-[#C9F34B]">
                <div className="flex items-center justify-between mb-3">
                  <Badge variant="live">LIVE • {tournament.name}</Badge>
                  <span className="text-xs font-bold text-[#17182C]/60">{fixture.roundLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {teamA && <TeamAvatar team={teamA} size="sm" />}
                    <span className="font-bold truncate">{teamA?.name ?? 'Team A'}</span>
                  </div>
                  <div className="rounded-xl bg-[#C9F34B] px-3 py-1 font-display text-2xl font-extrabold tabular-nums">
                    {fixture.aggregateScoreA} - {fixture.aggregateScoreB}
                  </div>
                  <div className="flex items-center gap-2 min-w-0 justify-end">
                    <span className="font-bold truncate">{teamB?.name ?? 'Team B'}</span>
                    {teamB && <TeamAvatar team={teamB} size="sm" />}
                  </div>
                </div>
                <div className="mt-4">
                  <Link href={`/tournaments/${tournament.id}?tab=scoring&fixture=${fixture.id}`}>
                    <Button variant="primary" size="sm" fullWidth>
                      <span>Open Courtside Scorer</span>
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Active Tournaments & Recently Completed Matches */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Tournaments */}
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">
              Active Tournaments
            </h2>
            <Link href="/tournaments" className="text-xs font-bold text-[#2638C7] hover:underline">
              All tournaments →
            </Link>
          </div>

          {!isHydrated ? (
            <Card className="h-36 animate-pulse bg-white/60" />
          ) : tournaments.length === 0 ? (
            <Card className="p-6 text-center bg-white/80">
              <p className="font-bold text-sm">No tournaments created yet.</p>
              <p className="text-xs text-[#17182C]/65 mt-1">
                Create your own 4-team Round Robin tournament or load the sample GOC Demo Cup.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <Link href="/tournaments?new=1">
                  <Button variant="coral" size="sm">
                    Create Tournament
                  </Button>
                </Link>
                <Button variant="outline" size="sm" onClick={handleLoadDemo}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Demo Tournament</span>
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-3">
              {tournaments.slice(0, 4).map((t) => {
                const completedCount = t.fixtures.filter((f) => f.status === 'completed').length;
                const totalCount = t.fixtures.length;
                const standings = calculateTournamentStandings(t);
                const leader = standings[0];

                return (
                  <Card key={t.id} interactive className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                      <Link href={`/tournaments/${t.id}`} className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={t.status === 'completed' ? 'navy' : 'blue'}>
                            {t.status === 'completed'
                              ? 'COMPLETED'
                              : t.status === 'finals_ready' || t.status === 'finals_live'
                              ? 'FINALS'
                              : 'LEAGUE'}
                          </Badge>
                          <span className="text-xs font-bold text-[#17182C]/60">
                            {t.teams.length} Teams • {completedCount}/{totalCount} Fixtures
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-2xl font-extrabold uppercase text-[#17182C] hover:text-[#2638C7] transition-colors">
                          {t.name}
                        </h3>
                      </Link>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: 'tournament', id: t.id, name: t.name })
                          }
                          aria-label={`Delete ${t.name}`}
                          className="w-8 h-8 rounded-full hover:bg-red-50 text-[#17182C]/45 hover:text-red-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <Link
                          href={`/tournaments/${t.id}`}
                          className="rounded-full bg-[#F5F2E8] hover:bg-[#C9F34B] px-3 py-1 text-xs font-bold text-[#17182C] transition-colors"
                        >
                          Open →
                        </Link>
                      </div>
                    </div>

                    <Link href={`/tournaments/${t.id}`} className="flex flex-wrap items-center gap-4 text-xs text-[#17182C]/70">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDate(t.date)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {t.venue || 'Court TBD'}
                      </span>
                      {leader && leader.pointsScored > 0 && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#2638C7]">
                          <Trophy className="w-3.5 h-3.5" />
                          Leader: {leader.team.name} ({leader.pointsScored} pts)
                        </span>
                      )}
                    </Link>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Recently Completed Matches */}
        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">
              Recent Results
            </h2>
            <Link href="/history" className="text-xs font-bold text-[#2638C7] hover:underline">
              Full history →
            </Link>
          </div>

          {!isHydrated ? (
            <Card className="h-36 animate-pulse bg-white/60" />
          ) : stats.totalCompletedCount === 0 ? (
            <Card className="p-6 text-center bg-white/80">
              <p className="font-bold text-sm">No completed matches yet.</p>
              <p className="text-xs text-[#17182C]/65 mt-1">
                Finished individual matches and league fixtures will appear here automatically.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {stats.completedIndividual.slice(0, 3).map((m) => {
                const winner =
                  m.winnerSide === 'A' ? m.teamA.name : m.winnerSide === 'B' ? m.teamB.name : 'Draw';
                return (
                  <Card key={m.id} interactive className="p-4">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#17182C]/55 mb-1.5">
                      <span>INDIVIDUAL • {formatDate(m.date)}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="lime">{winner} Won</Badge>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: 'match', id: m.id, name: m.name })
                          }
                          aria-label={`Delete ${m.name}`}
                          className="w-6 h-6 rounded-full hover:bg-red-50 text-[#17182C]/45 hover:text-red-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <Link
                      href={`/matches/${m.id}`}
                      className="flex items-center justify-between gap-2 text-sm font-extrabold"
                    >
                      <span className="truncate">{m.teamA.name}</span>
                      <span className="rounded-lg bg-[#17182C] text-[#C9F34B] px-2.5 py-0.5 font-mono text-xs shrink-0">
                        {m.set.teamAScore} - {m.set.teamBScore}
                      </span>
                      <span className="truncate text-right">{m.teamB.name}</span>
                    </Link>
                  </Card>
                );
              })}

              {stats.completedFixtures.slice(0, 4).map(({ tournament, fixture, teamA, teamB }) => {
                const winner =
                  fixture.winnerSide === 'A'
                    ? teamA?.name
                    : fixture.winnerSide === 'B'
                    ? teamB?.name
                    : 'Tied';
                return (
                  <Link key={fixture.id} href={`/tournaments/${tournament.id}?tab=fixtures`} className="block">
                    <Card interactive className="p-4">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#17182C]/55 mb-1.5">
                        <span className="truncate">{tournament.name}</span>
                        <Badge variant="lavender">{winner}</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-sm font-extrabold">
                        <span className="truncate">{teamA?.name ?? 'Team A'}</span>
                        <span className="rounded-lg bg-[#F5F2E8] text-[#17182C] px-2.5 py-0.5 font-mono text-xs shrink-0">
                          {fixture.aggregateScoreA} - {fixture.aggregateScoreB}
                        </span>
                        <span className="truncate text-right">{teamB?.name ?? 'Team B'}</span>
                      </div>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'tournament') {
            void deleteTournament(deleteTarget.id);
          } else {
            void deleteIndividualMatch(deleteTarget.id);
          }
        }}
        title={
          deleteTarget?.kind === 'tournament'
            ? 'Delete Tournament?'
            : 'Delete Individual Match?'
        }
        description={
          deleteTarget?.kind === 'tournament'
            ? `Permanently delete "${deleteTarget.name}" and all its fixtures, sets, and leaderboards from MongoDB?`
            : `Permanently delete "${deleteTarget?.name}" and its point history from MongoDB?`
        }
        confirmLabel={
          deleteTarget?.kind === 'tournament' ? 'Delete Tournament' : 'Delete Match'
        }
      />
    </div>
  );
}
