'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useGocData } from '@/lib/storage/context';
import { useAuth } from '@/components/auth/AuthGate';
import {
  applyManualScoreCorrection,
  applyPointToSet,
  createMatchSet,
  resetSetScore,
  undoLastEventInSet,
  updateSetPairs,
} from '@/lib/scoring/engine';
import { calculateIndividualMatchPlayerStats } from '@/lib/statistics/players';
import { IndividualMatch, ShotType, TeamSide } from '@/types';
import { LiveScoreboard } from '@/components/scoring/LiveScoreboard';
import { AiInsightsCard } from '@/components/ai/AiInsightsCard';
import { buildIndividualMatchSummary } from '@/lib/ai/build-summary';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { TrophySvg } from '@/components/ui/ShuttleIcon';
import { formatDate, formatDuration } from '@/lib/utils/format';
import { ArrowLeft, Award, CheckCircle2, RotateCcw } from 'lucide-react';

function IndividualMatchDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { isScorer } = useAuth();
  const { isHydrated, individualMatches, saveIndividualMatch } = useGocData();

  const match = useMemo(
    () => individualMatches.find((m) => m.id === params.id),
    [individualMatches, params.id]
  );

  const [sessionDelta, setSessionDelta] = useState(0);

  // Live timer ticker
  useEffect(() => {
    if (!match || match.status !== 'live' || !match.isTimerRunning) return;
    const interval = window.setInterval(() => {
      setSessionDelta((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [match]);

  const displayedSeconds = (match?.elapsedSeconds ?? 0) + sessionDelta;

  const persistMatchUpdate = async (updatedSet: IndividualMatch['set'], overrides?: Partial<IndividualMatch>) => {
    if (!match) return;
    const nextStatus: IndividualMatch['status'] =
      updatedSet.status === 'completed'
        ? 'completed'
        : updatedSet.status === 'live'
        ? 'live'
        : 'upcoming';

    const elapsedToSave = overrides?.elapsedSeconds ?? displayedSeconds;
    setSessionDelta(0);

    const nextMatch: IndividualMatch = {
      ...match,
      ...overrides,
      set: updatedSet,
      status: nextStatus,
      winnerSide: updatedSet.winnerSide ?? null,
      elapsedSeconds: elapsedToSave,
      isTimerRunning: nextStatus === 'completed' ? false : overrides?.isTimerRunning ?? match.isTimerRunning,
      completedAt: nextStatus === 'completed' ? (match.completedAt ?? new Date().toISOString()) : undefined,
      updatedAt: new Date().toISOString(),
    };
    await saveIndividualMatch(nextMatch);
  };

  if (!isHydrated) {
    return <Card className="h-72 animate-pulse bg-white/60" />;
  }

  if (!match) {
    return (
      <EmptyState
        title="Match Not Found"
        description="This individual match could not be found or was deleted."
        action={
          <Link href="/matches">
            <Button variant="primary">Back to Individual Matches</Button>
          </Link>
        }
      />
    );
  }

  const playerStats = calculateIndividualMatchPlayerStats(match);
  const winningTeam =
    match.winnerSide === 'A' ? match.teamA : match.winnerSide === 'B' ? match.teamB : null;
  const winningPairPlayers = winningTeam
    ? winningTeam.players.filter((p) =>
        (match.winnerSide === 'A' ? match.set.teamAPairIds : match.set.teamBPairIds).includes(p.id)
      )
    : [];

  const handleScorePoint = (side: TeamSide, shotType: ShotType, playerId?: string) => {
    const nextSet = applyPointToSet(match.set, { scoringTeam: side, shotType, playerId });
    void persistMatchUpdate(nextSet);
  };

  const handleUndo = () => {
    const nextSet = undoLastEventInSet(match.set);
    void persistMatchUpdate(nextSet);
  };

  const handleManualCorrection = (
    newA: number,
    newB: number,
    note?: string,
    forceComplete?: boolean
  ) => {
    const nextSet = applyManualScoreCorrection(match.set, {
      newScoreA: newA,
      newScoreB: newB,
      note,
      forceComplete,
    });
    void persistMatchUpdate(nextSet);
  };

  const handleResetSet = () => {
    const nextSet = resetSetScore(match.set, true);
    setSessionDelta(0);
    void persistMatchUpdate(nextSet, { elapsedSeconds: 0, isTimerRunning: true });
  };

  const handleChangePairs = (pairA: [string, string], pairB: [string, string]) => {
    const nextSet = updateSetPairs(match.set, pairA, pairB);
    void persistMatchUpdate(nextSet);
  };

  const handleToggleTimer = () => {
    void persistMatchUpdate(match.set, {
      isTimerRunning: !match.isTimerRunning,
      elapsedSeconds: displayedSeconds,
    });
  };

  const handleRematch = async () => {
    const now = new Date().toISOString();
    const rematch: IndividualMatch = {
      ...match,
      id: `match_${Date.now().toString(36)}`,
      name: `${match.name} (Rematch)`,
      createdAt: now,
      updatedAt: now,
      completedAt: undefined,
      status: 'live',
      winnerSide: null,
      elapsedSeconds: 0,
      isTimerRunning: true,
      set: createMatchSet({
        setNumber: 1,
        targetPoints: match.targetPoints,
        winByTwo: match.winByTwo,
        teamAPairIds: [...match.set.teamAPairIds] as [string, string],
        teamBPairIds: [...match.set.teamBPairIds] as [string, string],
        status: 'live',
      }),
    };
    await saveIndividualMatch(rematch);
    router.push(`/matches/${rematch.id}`);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/matches"
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#17182C] border border-[#17182C]/10 hover:border-[#2638C7]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Individual Matches</span>
        </Link>

        <div className="flex items-center gap-2 text-xs font-bold text-[#17182C]/65">
          <span>{formatDate(match.date)}</span>
          <span>•</span>
          <span>Doubles Match</span>
        </div>
      </div>

      {/* Match Completion Summary Card */}
      {match.status === 'completed' && winningTeam && (
        <Card tone="lime" className="p-6 sm:p-7 border-2 border-[#17182C]/15">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-3xl bg-white flex items-center justify-center shadow-sm shrink-0">
                <TrophySvg className="w-12 h-12" />
              </div>
              <div>
                <Badge variant="navy" className="mb-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C9F34B]" />
                  MATCH COMPLETED
                </Badge>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#17182C] leading-none">
                  {winningTeam.name} Wins!
                </h2>
                <p className="mt-1.5 text-sm font-bold text-[#17182C]/80">
                  Final Score: {match.set.teamAScore} – {match.set.teamBScore} • Winning Pair:{' '}
                  {winningPairPlayers.map((p) => p.name).join(' & ')}
                </p>
                <p className="text-xs font-semibold text-[#17182C]/65 mt-0.5">
                  Duration: {formatDuration(match.elapsedSeconds)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {isScorer && (
                <Button variant="navy" onClick={handleRematch}>
                  <RotateCcw className="w-4 h-4" />
                  <span>Play Rematch</span>
                </Button>
              )}
              <Link href="/history">
                <Button variant="outline" className="bg-white">
                  <span>View Match History</span>
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* Live Scoreboard */}
      <LiveScoreboard
        title={match.name}
        subtitle={`${match.teamA.name} vs ${match.teamB.name}`}
        setLabel="Individual Doubles"
        teamA={match.teamA}
        teamB={match.teamB}
        set={match.set}
        elapsedSeconds={displayedSeconds}
        isTimerRunning={Boolean(match.isTimerRunning)}
        onToggleTimer={handleToggleTimer}
        onScorePoint={handleScorePoint}
        onUndo={handleUndo}
        onManualCorrection={handleManualCorrection}
        onResetSet={handleResetSet}
        onChangePairs={handleChangePairs}
        readOnly={!isScorer}
      />

      {/* Groq AI Match Insights */}
      <AiInsightsCard
        title="AI Match Insights"
        contextType="individual_match"
        summary={buildIndividualMatchSummary(match)}
        contextKey={`ind_${match.id}_${match.status}`}
      />

      {/* Individual Player Statistics Summary */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#2638C7]" />
            <h3 className="font-display text-2xl font-extrabold uppercase">
              Player Match Breakdown
            </h3>
          </div>
          <span className="text-xs text-[#17182C]/60">
            Point attribution reflects manually tagged shots during scoring.
          </span>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[560px] text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#17182C]/10 text-[11px] font-extrabold uppercase tracking-wider text-[#17182C]/60">
                <th className="py-2.5 pr-4">Player</th>
                <th className="py-2.5 px-3">Team</th>
                <th className="py-2.5 px-3 text-right">Points Won</th>
                <th className="py-2.5 px-3 text-right">Smash</th>
                <th className="py-2.5 px-3 text-right">Drop</th>
                <th className="py-2.5 px-3 text-right">Net</th>
                <th className="py-2.5 pl-3 text-right">Sets Played</th>
              </tr>
            </thead>
            <tbody>
              {playerStats.map((ps) => (
                <tr key={ps.playerId} className="border-b border-[#17182C]/5 last:border-0">
                  <td className="py-3 pr-4 font-bold">{ps.playerName}</td>
                  <td className="py-3 px-3">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                      style={{ backgroundColor: ps.teamColor }}
                    >
                      {ps.teamName}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold">{ps.totalPointsWon}</td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-[#F16C50]">
                    {ps.smashWinners}
                  </td>
                  <td className="py-3 px-3 text-right font-mono">{ps.dropWinners}</td>
                  <td className="py-3 px-3 text-right font-mono">{ps.netWinners}</td>
                  <td className="py-3 pl-3 text-right font-mono">{ps.setsPlayed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default function IndividualMatchDetailPage() {
  return (
    <Suspense fallback={<Card className="h-72 animate-pulse bg-white/60" />}>
      <IndividualMatchDetailContent />
    </Suspense>
  );
}
