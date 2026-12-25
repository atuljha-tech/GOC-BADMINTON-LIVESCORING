'use client';

import React, { useMemo, useState } from 'react';
import { Fixture, ShotType, Team, TeamSide, Tournament } from '@/types';
import {
  applyManualScoreCorrection,
  applyPointToSet,
  createMatchSet,
  resetSetScore,
  undoLastEventInSet,
  updateSetPairs,
} from '@/lib/scoring/engine';
import { recomputeFixtureTotals } from '@/lib/tournament/fixtures';
import {
  evaluateFixtureParticipation,
  suggestNextSetPair,
} from '@/lib/tournament/participation';
import { LiveScoreboard } from '@/components/scoring/LiveScoreboard';
import { AiInsightsCard } from '@/components/ai/AiInsightsCard';
import { buildLiveFixtureSummary } from '@/lib/ai/build-summary';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { cn } from '@/lib/utils/cn';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  Settings2,
  ShieldAlert,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';

export function TournamentLiveScoringTab({
  tournament,
  selectedFixtureId,
  onSelectFixture,
  onUpdateFixture,
  onGoToStandings,
  onEditTournament,
  onAddMatchRequest,
  readOnly = false,
}: {
  tournament: Tournament;
  selectedFixtureId: string | null;
  onSelectFixture: (fixtureId: string) => void;
  onUpdateFixture: (updatedFixture: Fixture) => void;
  onGoToStandings: () => void;
  onEditTournament?: () => void;
  onAddMatchRequest?: () => void;
  readOnly?: boolean;
}) {
  const allFixtures = useMemo(
    () => [
      ...tournament.fixtures,
      ...(tournament.finalFixture ? [tournament.finalFixture] : []),
    ],
    [tournament.fixtures, tournament.finalFixture]
  );

  const activeFixture = useMemo(() => {
    if (selectedFixtureId) {
      const found = allFixtures.find((f) => f.id === selectedFixtureId);
      if (found) return found;
    }
    return (
      allFixtures.find((f) => f.status === 'live') ??
      allFixtures.find((f) => f.status === 'upcoming') ??
      allFixtures[0] ??
      null
    );
  }, [allFixtures, selectedFixtureId]);

  const teamMap = useMemo(
    () => new Map(tournament.teams.map((t) => [t.id, t])),
    [tournament.teams]
  );

  const [activeSetIdxByFixture, setActiveSetIdxByFixture] = useState<Record<string, number>>({});
  const [pairAOverrides, setPairAOverrides] = useState<Record<string, [string, string]>>({});
  const [pairBOverrides, setPairBOverrides] = useState<Record<string, [string, string]>>({});
  const [pairError, setPairError] = useState('');
  const [showOverrideConfirm, setShowOverrideConfirm] = useState(false);

  const activeSetIdx = useMemo(() => {
    if (!activeFixture) return 0;
    const override = activeSetIdxByFixture[activeFixture.id];
    if (typeof override === 'number' && override < activeFixture.sets.length) {
      return override;
    }
    const nextIdx = activeFixture.sets.findIndex((s) => s.status !== 'completed');
    return nextIdx >= 0 ? nextIdx : Math.max(0, activeFixture.sets.length - 1);
  }, [activeFixture, activeSetIdxByFixture]);

  const setActiveSetIdx = (idx: number) => {
    if (!activeFixture) return;
    setActiveSetIdxByFixture((prev) => ({ ...prev, [activeFixture.id]: idx }));
    setPairError('');
  };

  const currentSet = activeFixture?.sets[activeSetIdx];
  const teamA = activeFixture ? teamMap.get(activeFixture.teamAId) : undefined;
  const teamB = activeFixture ? teamMap.get(activeFixture.teamBId) : undefined;

  const setKey = activeFixture && currentSet ? `${activeFixture.id}::${currentSet.id}` : '';

  const defaultPairA = useMemo<[string, string]>(() => {
    if (!currentSet || !teamA || !activeFixture) return ['', ''];
    if (currentSet.status === 'upcoming' && activeSetIdx > 0) {
      return suggestNextSetPair(teamA, activeFixture.sets.slice(0, activeSetIdx), 'A');
    }
    return [...currentSet.teamAPairIds] as [string, string];
  }, [activeFixture, activeSetIdx, currentSet, teamA]);

  const defaultPairB = useMemo<[string, string]>(() => {
    if (!currentSet || !teamB || !activeFixture) return ['', ''];
    if (currentSet.status === 'upcoming' && activeSetIdx > 0) {
      return suggestNextSetPair(teamB, activeFixture.sets.slice(0, activeSetIdx), 'B');
    }
    return [...currentSet.teamBPairIds] as [string, string];
  }, [activeFixture, activeSetIdx, currentSet, teamB]);

  const pairA = (setKey && pairAOverrides[setKey]) || defaultPairA;
  const pairB = (setKey && pairBOverrides[setKey]) || defaultPairB;

  const setPairA: React.Dispatch<React.SetStateAction<[string, string]>> = (updater) => {
    if (!setKey) return;
    setPairAOverrides((prev) => {
      const current = prev[setKey] ?? defaultPairA;
      return {
        ...prev,
        [setKey]: typeof updater === 'function' ? updater(current) : updater,
      };
    });
  };

  const setPairB: React.Dispatch<React.SetStateAction<[string, string]>> = (updater) => {
    if (!setKey) return;
    setPairBOverrides((prev) => {
      const current = prev[setKey] ?? defaultPairB;
      return {
        ...prev,
        [setKey]: typeof updater === 'function' ? updater(current) : updater,
      };
    });
  };

  if (!activeFixture || !teamA || !teamB || !currentSet) {
    return (
      <Card className="p-8 text-center">
        <p className="font-bold">No fixtures available in this tournament yet.</p>
      </Card>
    );
  }

  const participation = evaluateFixtureParticipation(activeFixture, teamA, teamB);
  const allSetsCompleted = activeFixture.sets.every((s) => s.status === 'completed');
  const requiresParticipationCheck =
    activeFixture.stage === 'league' && tournament.config.enforceParticipationRule;

  const persistSets = (
    nextSets: Fixture['sets'],
    options?: { forceComplete?: boolean; overrideReason?: string }
  ) => {
    const setsDone = nextSets.every((s) => s.status === 'completed');
    const tempFixture: Fixture = {
      ...activeFixture,
      sets: nextSets,
    };
    const nextParticipation = evaluateFixtureParticipation(tempFixture, teamA, teamB);

    let nextStatus: Fixture['status'] = 'live';
    if (setsDone) {
      if (
        !requiresParticipationCheck ||
        nextParticipation.allFulfilled ||
        activeFixture.participationOverridden ||
        options?.forceComplete
      ) {
        nextStatus = 'completed';
      } else {
        // Keep live until participation rule is satisfied or explicitly overridden
        nextStatus = 'live';
      }
    } else if (nextSets.every((s) => s.status === 'upcoming')) {
      nextStatus = 'upcoming';
    }

    const updated = recomputeFixtureTotals({
      ...tempFixture,
      status: nextStatus,
      startedAt: activeFixture.startedAt ?? new Date().toISOString(),
      completedAt: nextStatus === 'completed' ? (activeFixture.completedAt ?? new Date().toISOString()) : undefined,
      participationOverridden:
        options?.forceComplete ? true : activeFixture.participationOverridden,
      participationOverrideReason:
        options?.overrideReason ?? activeFixture.participationOverrideReason,
    });

    onUpdateFixture(updated);
  };

  const handleStartSetWithPairs = () => {
    setPairError('');
    if (!pairA[0] || !pairA[1] || pairA[0] === pairA[1]) {
      setPairError(`Select 2 distinct players for ${teamA.name}.`);
      return;
    }
    if (!pairB[0] || !pairB[1] || pairB[0] === pairB[1]) {
      setPairError(`Select 2 distinct players for ${teamB.name}.`);
      return;
    }

    const nextSets = activeFixture.sets.map((s, idx) =>
      idx === activeSetIdx
        ? {
            ...s,
            teamAPairIds: [...pairA] as [string, string],
            teamBPairIds: [...pairB] as [string, string],
            teamAParticipantIds: Array.from(new Set([...s.teamAParticipantIds, ...pairA])),
            teamBParticipantIds: Array.from(new Set([...s.teamBParticipantIds, ...pairB])),
            status: 'live' as const,
            startedAt: s.startedAt ?? new Date().toISOString(),
          }
        : s
    );

    persistSets(nextSets);
  };

  const handleScorePoint = (side: TeamSide, shotType: ShotType, playerId?: string) => {
    const nextSet = applyPointToSet(currentSet, { scoringTeam: side, shotType, playerId });
    const nextSets = activeFixture.sets.map((s, idx) => (idx === activeSetIdx ? nextSet : s));
    persistSets(nextSets);
  };

  const handleUndo = () => {
    const nextSet = undoLastEventInSet(currentSet);
    const nextSets = activeFixture.sets.map((s, idx) => (idx === activeSetIdx ? nextSet : s));
    persistSets(nextSets);
  };

  const handleManualCorrection = (
    newA: number,
    newB: number,
    note?: string,
    forceComplete?: boolean
  ) => {
    const nextSet = applyManualScoreCorrection(currentSet, {
      newScoreA: newA,
      newScoreB: newB,
      note,
      forceComplete,
    });
    const nextSets = activeFixture.sets.map((s, idx) => (idx === activeSetIdx ? nextSet : s));
    persistSets(nextSets);
  };

  const handleResetSet = () => {
    const nextSet = resetSetScore(currentSet, false);
    const nextSets = activeFixture.sets.map((s, idx) => (idx === activeSetIdx ? nextSet : s));
    persistSets(nextSets);
  };

  const handleChangePairs = (nextA: [string, string], nextB: [string, string]) => {
    const nextSet = updateSetPairs(currentSet, nextA, nextB);
    const nextSets = activeFixture.sets.map((s, idx) => (idx === activeSetIdx ? nextSet : s));
    persistSets(nextSets);
  };

  const handleAddDeciderSet = () => {
    const decider = createMatchSet({
      setNumber: activeFixture.sets.length + 1,
      targetPoints: tournament.config.pointsPerSet,
      winByTwo: tournament.config.winByTwo,
      teamAPairIds: suggestNextSetPair(teamA, activeFixture.sets, 'A'),
      teamBPairIds: suggestNextSetPair(teamB, activeFixture.sets, 'B'),
      status: 'upcoming',
    });
    const nextSets = [...activeFixture.sets, decider];
    persistSets(nextSets);
    setActiveSetIdx(nextSets.length - 1);
  };

  const handleRemoveLastUpcomingSet = () => {
    if (activeFixture.sets.length <= 1) return;
    const last = activeFixture.sets[activeFixture.sets.length - 1];
    if (last?.status !== 'upcoming') return;
    const nextSets = activeFixture.sets.slice(0, -1);
    persistSets(nextSets);
    if (activeSetIdx >= nextSets.length) {
      setActiveSetIdx(nextSets.length - 1);
    }
  };

  const renderPairPickerForTeam = (
    team: Team,
    side: 'A' | 'B',
    selectedPair: [string, string],
    setSelectedPair: React.Dispatch<React.SetStateAction<[string, string]>>,
    summary: typeof participation.teamA
  ) => {
    const togglePlayer = (playerId: string) => {
      setPairError('');
      setSelectedPair((prev) => {
        if (prev[0] === playerId) return [prev[1], ''];
        if (prev[1] === playerId) return [prev[0], ''];
        if (!prev[0]) return [playerId, prev[1]];
        if (!prev[1]) return [prev[0], playerId];
        // Replace second slot
        return [prev[0], playerId];
      });
    };

    return (
      <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TeamAvatar team={team} size="xs" />
            <span className="font-display text-xl font-extrabold uppercase">{team.name}</span>
          </div>
          <span className="text-xs font-extrabold text-[#2638C7]">
            {selectedPair.filter(Boolean).length}/2 Active
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {summary.players.map(({ player, setsPlayed, participated }) => {
            const isSelected = selectedPair.includes(player.id);
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => togglePlayer(player.id)}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left border-2 transition-all cursor-pointer',
                  isSelected
                    ? side === 'A'
                      ? 'bg-[#2638C7] text-white border-[#2638C7]'
                      : 'bg-[#F16C50] text-white border-[#F16C50]'
                    : 'bg-white text-[#17182C] border-[#17182C]/10 hover:border-[#2638C7]'
                )}
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">{player.name}</div>
                  <div
                    className={cn(
                      'text-[10px] font-bold',
                      isSelected ? 'text-white/80' : 'text-[#17182C]/55'
                    )}
                  >
                    {isSelected
                      ? 'ACTIVE PAIR'
                      : participated
                      ? `Played Set ${setsPlayed.join(', ')}`
                      : 'Must play before end'}
                  </div>
                </div>
                {participated ? (
                  <CheckCircle2
                    className={cn('w-4 h-4 shrink-0', isSelected ? 'text-[#C9F34B]' : 'text-emerald-600')}
                  />
                ) : (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[9px] font-extrabold shrink-0',
                      isSelected
                        ? 'bg-[#C9F34B] text-[#17182C]'
                        : 'bg-amber-100 text-amber-800'
                    )}
                  >
                    0 SETS
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Fixture Switcher Bar */}
      <Card className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xs font-extrabold uppercase text-[#17182C]/60 shrink-0">
              Select Fixture:
            </span>
            <select
              value={activeFixture.id}
              onChange={(e) => onSelectFixture(e.target.value)}
              className="w-full sm:w-auto max-w-full min-w-0 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 px-3 py-2 text-sm font-extrabold"
            >
              {allFixtures.map((f) => {
                const tA = teamMap.get(f.teamAId);
                const tB = teamMap.get(f.teamBId);
                return (
                  <option key={f.id} value={f.id}>
                    {f.stage === 'final' ? '🏆 GRAND FINAL: ' : `#${f.order}: `}
                    {tA?.name} vs {tB?.name} ({f.status.toUpperCase()})
                  </option>
                );
              })}
            </select>
            {onAddMatchRequest && (
              <Button variant="primary" size="sm" onClick={onAddMatchRequest}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Match</span>
              </Button>
            )}
            {onEditTournament && (
              <Button variant="outline" size="sm" onClick={onEditTournament}>
                <Settings2 className="w-3.5 h-3.5" />
                <span>Squads &amp; Format</span>
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeFixture.sets.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSetIdx(idx)}
                className={cn(
                  'rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-extrabold border cursor-pointer transition-all whitespace-nowrap',
                  activeSetIdx === idx
                    ? 'bg-[#17182C] text-[#C9F34B] border-[#17182C]'
                    : 'bg-[#F5F2E8] text-[#17182C] border-[#17182C]/10'
                )}
              >
                Set {s.setNumber} ({s.teamAScore}-{s.teamBScore})
              </button>
            ))}
            {!readOnly && activeFixture.sets.length < 7 && (
              <button
                type="button"
                onClick={handleAddDeciderSet}
                title="Add another set to this fixture"
                className="inline-flex items-center gap-1 rounded-full bg-[#C9F34B] text-[#17182C] border border-[#17182C]/15 px-3 py-1.5 text-xs font-extrabold cursor-pointer hover:brightness-95 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Set</span>
              </button>
            )}
            {!readOnly &&
              activeFixture.sets.length > 1 &&
              activeFixture.sets[activeFixture.sets.length - 1]?.status === 'upcoming' && (
                <button
                  type="button"
                  onClick={handleRemoveLastUpcomingSet}
                  title="Remove last unstarted set"
                  aria-label="Remove last upcoming set"
                  className="inline-flex items-center gap-1 rounded-full bg-white text-red-600 border border-red-200 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer hover:bg-red-50 whitespace-nowrap"
                >
                  <Minus className="w-3.5 h-3.5" />
                  <span>Set {activeFixture.sets.length}</span>
                </button>
              )}
          </div>
        </div>
      </Card>

      {/* Player Participation Tracker Bar */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#2638C7]" />
            <h3 className="font-display text-xl font-extrabold uppercase">
              Squad Participation Tracker
            </h3>
          </div>
          {participation.allFulfilled ? (
            <Badge variant="lime">
              <CheckCircle2 className="w-3.5 h-3.5" />
              All Players Participated
            </Badge>
          ) : (
            <Badge variant="coral">
              {participation.teamA.missingPlayers.length + participation.teamB.missingPlayers.length}{' '}
              Players Pending Participation
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {[participation.teamA, participation.teamB].map((summary) => (
            <div key={summary.teamId} className="rounded-2xl bg-[#F5F2E8] p-3">
              <div className="font-extrabold uppercase text-[#17182C]/70 mb-2">
                {summary.teamName}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {summary.players.map(({ player, setsPlayed, participated }) => (
                  <span
                    key={player.id}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold border',
                      participated
                        ? 'bg-[#C9F34B] text-[#17182C] border-[#17182C]/15'
                        : 'bg-white text-[#17182C]/70 border-amber-300'
                    )}
                  >
                    <span>{player.name}</span>
                    <span className="text-[10px] opacity-75">
                      {participated ? `S${setsPlayed.join(',')}` : 'Sub'}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Participation Rule Block Banner when all sets ended but someone didn't play */}
      {allSetsCompleted &&
        activeFixture.status !== 'completed' &&
        requiresParticipationCheck &&
        !participation.allFulfilled && (
          <Card className="p-5 border-2 border-[#F16C50] bg-[#F16C50]/10">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-6 h-6 text-[#F16C50] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-2xl font-extrabold uppercase text-[#17182C]">
                    Participation Rule Incomplete
                  </h3>
                  <p className="text-xs sm:text-sm text-[#17182C]/80 mt-1 break-words">
                    Every squad member must play in at least one set before completing this league
                    fixture. Missing:{' '}
                    <strong>
                      {[
                        ...participation.teamA.missingPlayers.map((p) => `${p.name} (${teamA.name})`),
                        ...participation.teamB.missingPlayers.map((p) => `${p.name} (${teamB.name})`),
                      ].join(', ')}
                    </strong>
                    . You can edit set pairs, add a set, or explicitly override below.
                  </p>
                </div>
              </div>
              {!readOnly && (
                <Button variant="coral" size="sm" onClick={() => setShowOverrideConfirm(true)}>
                  <AlertTriangle className="w-4 h-4" />
                  <span>Organiser Override &amp; Complete</span>
                </Button>
              )}
            </div>
          </Card>
        )}

      {/* Fixture Completion Banner */}
      {activeFixture.status === 'completed' && (
        <Card tone="lime" className="p-5 sm:p-6 border-2 border-[#17182C]/15">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <Badge variant="navy" className="mb-1.5">
                {activeFixture.stage === 'final' ? 'GRAND FINAL COMPLETED' : 'FIXTURE COMPLETED'}
              </Badge>
              <h3 className="font-display text-3xl font-extrabold uppercase text-[#17182C]">
                Aggregate: {teamA.name} {activeFixture.aggregateScoreA} –{' '}
                {activeFixture.aggregateScoreB} {teamB.name}
              </h3>
              <p className="text-xs sm:text-sm font-bold text-[#17182C]/80 mt-1">
                {activeFixture.stage === 'final'
                  ? activeFixture.isTie
                    ? 'Aggregate is tied! Add a decider set below to crown a champion.'
                    : `Champion: ${
                        activeFixture.winnerSide === 'A' ? teamA.name : teamB.name
                      }!`
                  : `Tournament Points Awarded: +${activeFixture.aggregateScoreA} to ${teamA.name}, +${activeFixture.aggregateScoreB} to ${teamB.name}`}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {!readOnly && activeFixture.stage === 'final' && activeFixture.isTie && (
                <Button variant="navy" onClick={handleAddDeciderSet}>
                  <Plus className="w-4 h-4" />
                  <span>Play Decider Set</span>
                </Button>
              )}
              <Button variant="navy" onClick={onGoToStandings}>
                <Trophy className="w-4 h-4 text-[#C9F34B]" />
                <span>View Points Table</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Pre-Set Pair Selection OR Live Scoreboard */}
      {currentSet.status === 'upcoming' ? (
        readOnly ? (
          <Card className="p-6 sm:p-8 text-center space-y-2 border-2 border-[#17182C]/10">
            <Badge variant="lavender" className="mx-auto">
              SET {currentSet.setNumber} OF {activeFixture.sets.length} • UPCOMING
            </Badge>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#17182C]">
              Waiting for Scorer to Start Set {currentSet.setNumber}
            </h3>
            <p className="text-xs sm:text-sm text-[#17182C]/65">
              You are viewing in read-only mode. Once the scorer locks the doubles pairs, live
              scores will appear here automatically.
            </p>
          </Card>
        ) : (
        <Card className="p-5 sm:p-7 space-y-5 border-2 border-[#2638C7]/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Badge variant="blue" className="mb-1.5">
                SET {currentSet.setNumber} OF {activeFixture.sets.length} • PAIR SELECTION
              </Badge>
              <h3 className="font-display text-3xl font-extrabold uppercase">
                Select Doubles Pairs for Set {currentSet.setNumber}
              </h3>
              <p className="text-xs text-[#17182C]/70 mt-0.5">
                Pick 2 active players from each team. Remaining players act as substitutes for this
                set.
              </p>
            </div>

            {activeSetIdx > 0 && (
              <Button
                variant="lime"
                size="sm"
                onClick={() => {
                  const prior = activeFixture.sets.slice(0, activeSetIdx);
                  setPairA(suggestNextSetPair(teamA, prior, 'A'));
                  setPairB(suggestNextSetPair(teamB, prior, 'B'));
                }}
              >
                <Sparkles className="w-4 h-4" />
                <span>Auto-Rotate Substitutes In</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {renderPairPickerForTeam(teamA, 'A', pairA, setPairA, participation.teamA)}
            {renderPairPickerForTeam(teamB, 'B', pairB, setPairB, participation.teamB)}
          </div>

          {pairError && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700">
              {pairError}
            </p>
          )}

          <div className="flex justify-end">
            <Button variant="primary" size="lg" onClick={handleStartSetWithPairs} className="w-full sm:w-auto">
              <span>Lock Pairs & Start Set {currentSet.setNumber}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
        )
      ) : (
        <div className="space-y-4">
          <LiveScoreboard
            title={`${teamA.name} vs ${teamB.name}`}
            subtitle={
              activeFixture.stage === 'final'
                ? 'Grand Final Championship Match'
                : `${activeFixture.roundLabel || 'League Fixture'} • Aggregate ${activeFixture.aggregateScoreA} - ${activeFixture.aggregateScoreB}`
            }
            setLabel={`Set ${currentSet.setNumber} of ${activeFixture.sets.length}`}
            teamA={teamA}
            teamB={teamB}
            set={currentSet}
            elapsedSeconds={activeFixture.elapsedSeconds}
            onScorePoint={handleScorePoint}
            onUndo={handleUndo}
            onManualCorrection={handleManualCorrection}
            onResetSet={handleResetSet}
            onChangePairs={handleChangePairs}
            readOnly={readOnly}
            headerActions={
              currentSet.status === 'completed' && activeSetIdx < activeFixture.sets.length - 1 ? (
                <Button
                  variant="lime"
                  size="sm"
                  onClick={() => setActiveSetIdx(activeSetIdx + 1)}
                >
                  <span>Proceed to Set {activeSetIdx + 2}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              ) : null
            }
          />
        </div>
      )}

      <ConfirmDialog
        open={showOverrideConfirm}
        onClose={() => setShowOverrideConfirm(false)}
        onConfirm={() =>
          persistSets(activeFixture.sets, {
            forceComplete: true,
            overrideReason: 'Organiser explicitly overrode participation rule.',
          })
        }
        variant="coral"
        title="Override Participation Rule?"
        description="Some squad players did not participate in either set of this fixture. Confirming will mark the fixture complete and award cumulative points anyway."
        confirmLabel="Override & Complete Fixture"
      />

      <AiInsightsCard
        title="Courtside AI Insights"
        contextType="live_scoring"
        summary={buildLiveFixtureSummary(tournament, activeFixture)}
        contextKey={`live_fix_${activeFixture.id}_${activeFixture.status}_${activeSetIdx}`}
      />
    </div>
  );
}
