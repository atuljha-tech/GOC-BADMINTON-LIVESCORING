'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MatchSet, ShotType, Team, TeamSide } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { playPointTapSound } from '@/lib/utils/audio';
import { formatDuration } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

const POINT_COOLDOWN_MS = 5000;

const SHOT_TYPES: Array<{ value: ShotType; label: string; short: string }> = [
  { value: 'smash', label: 'Smash Winner', short: 'Smash' },
  { value: 'drop', label: 'Drop Winner', short: 'Drop' },
  { value: 'net', label: 'Net Winner', short: 'Net' },
  { value: 'opponent_error', label: 'Opponent Error', short: 'Opp Error' },
  { value: 'other', label: 'Standard / Other', short: 'Other' },
];

interface LiveScoreboardProps {
  title: string;
  subtitle?: string;
  setLabel?: string;
  teamA: Team;
  teamB: Team;
  set: MatchSet;
  elapsedSeconds?: number;
  isTimerRunning?: boolean;
  onToggleTimer?: () => void;
  onScorePoint: (side: TeamSide, shotType: ShotType, playerId?: string) => void;
  onUndo: () => void;
  onManualCorrection: (newA: number, newB: number, note?: string, forceComplete?: boolean) => void;
  onResetSet: () => void;
  onChangePairs: (teamAPairIds: [string, string], teamBPairIds: [string, string]) => void;
  readOnly?: boolean;
  headerActions?: React.ReactNode;
}

export function LiveScoreboard({
  title,
  subtitle,
  setLabel,
  teamA,
  teamB,
  set,
  elapsedSeconds = 0,
  isTimerRunning = false,
  onToggleTimer,
  onScorePoint,
  onUndo,
  onManualCorrection,
  onResetSet,
  onChangePairs,
  readOnly = false,
  headerActions,
}: LiveScoreboardProps) {
  const [selectedShot, setSelectedShot] = useState<ShotType>('other');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [showPairModal, setShowPairModal] = useState(false);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Pair modal state
  const [draftPairA, setDraftPairA] = useState<[string, string]>(set.teamAPairIds);
  const [draftPairB, setDraftPairB] = useState<[string, string]>(set.teamBPairIds);
  const [pairError, setPairError] = useState('');

  // Manual correction state
  const [corrA, setCorrA] = useState<string>(String(set.teamAScore));
  const [corrB, setCorrB] = useState<string>(String(set.teamBScore));
  const [corrNote, setCorrNote] = useState('');
  const [corrComplete, setCorrComplete] = useState(false);

  // Sound toggle (enabled by default so every +1 tap gives instant audio feedback)
  const [soundEnabled, setSoundEnabled] = useState(true);

  // 5-second freeze / cooldown after every +1 tap to prevent accidental double scoring
  const cooldownUntilRef = useRef<number>(0);
  const [cooldownState, setCooldownState] = useState<{ setId: string; remainingMs: number } | null>(
    null
  );

  const cooldownRemainingMs =
    cooldownState && cooldownState.setId === set.id ? cooldownState.remainingMs : 0;
  const isCooldownActive = cooldownRemainingMs > 0;
  const cooldownSeconds = Math.ceil(cooldownRemainingMs / 1000);
  const cooldownPct = Math.min(100, Math.max(0, (cooldownRemainingMs / POINT_COOLDOWN_MS) * 100));

  const clearCooldown = () => {
    cooldownUntilRef.current = 0;
    setCooldownState(null);
  };

  useEffect(() => {
    if (!isCooldownActive) return;
    const activeSetId = set.id;
    const interval = window.setInterval(() => {
      const remaining = cooldownUntilRef.current - Date.now();
      if (remaining <= 0) {
        cooldownUntilRef.current = 0;
        setCooldownState(null);
      } else {
        setCooldownState({ setId: activeSetId, remainingMs: remaining });
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [isCooldownActive, set.id]);

  const playerMap = useMemo(() => {
    const map = new Map<string, { name: string; side: TeamSide }>();
    teamA.players.forEach((p) => map.set(p.id, { name: p.name, side: 'A' }));
    teamB.players.forEach((p) => map.set(p.id, { name: p.name, side: 'B' }));
    return map;
  }, [teamA, teamB]);

  const activePlayersA = teamA.players.filter((p) => set.teamAPairIds.includes(p.id));
  const activePlayersB = teamB.players.filter((p) => set.teamBPairIds.includes(p.id));

  const isCompleted = set.status === 'completed';

  const handleScoreClick = (side: TeamSide) => {
    if (readOnly || isCompleted) return;
    const now = Date.now();
    if (now < cooldownUntilRef.current) return;

    // Immediately lock both +1 buttons for 5 seconds
    cooldownUntilRef.current = now + POINT_COOLDOWN_MS;
    setCooldownState({ setId: set.id, remainingMs: POINT_COOLDOWN_MS });

    if (soundEnabled) {
      playPointTapSound();
    }

    // Only attribute player if player belongs to the scoring team
    const chosenPlayer =
      selectedPlayerId && playerMap.get(selectedPlayerId)?.side === side
        ? selectedPlayerId
        : undefined;

    onScorePoint(side, selectedShot, chosenPlayer);
    // Reset optional tags after recording so next tap isn't accidentally misattributed
    setSelectedShot('other');
    setSelectedPlayerId('');
  };

  const openPairModal = () => {
    setDraftPairA([...set.teamAPairIds] as [string, string]);
    setDraftPairB([...set.teamBPairIds] as [string, string]);
    setPairError('');
    setShowPairModal(true);
  };

  const savePairs = () => {
    if (!draftPairA[0] || !draftPairA[1] || draftPairA[0] === draftPairA[1]) {
      setPairError(`Select 2 distinct players for ${teamA.name}.`);
      return;
    }
    if (!draftPairB[0] || !draftPairB[1] || draftPairB[0] === draftPairB[1]) {
      setPairError(`Select 2 distinct players for ${teamB.name}.`);
      return;
    }
    onChangePairs(draftPairA, draftPairB);
    setShowPairModal(false);
  };

  const openCorrectionModal = () => {
    setCorrA(String(set.teamAScore));
    setCorrB(String(set.teamBScore));
    setCorrNote('');
    setCorrComplete(set.status === 'completed');
    setShowCorrectionModal(true);
  };

  const saveCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    const numA = Number.parseInt(corrA, 10);
    const numB = Number.parseInt(corrB, 10);
    if (Number.isNaN(numA) || Number.isNaN(numB) || numA < 0 || numB < 0) return;
    onManualCorrection(numA, numB, corrNote.trim() || undefined, corrComplete);
    setShowCorrectionModal(false);
  };

  const recentEvents = useMemo(() => [...set.events].reverse(), [set.events]);

  return (
    <div className="space-y-4">
      {/* Main Neo-Bubble Electric Blue Scoreboard */}
      <Card tone="blue" className="court-grid-bg relative overflow-hidden p-5 sm:p-7">
        {/* Top Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex flex-wrap items-center gap-2">
            {isCompleted ? (
              <Badge variant="lime">
                <CheckCircle2 className="w-3.5 h-3.5" />
                SET COMPLETED
              </Badge>
            ) : set.status === 'live' ? (
              <Badge variant="live">LIVE SCORING</Badge>
            ) : (
              <Badge variant="lavender">READY TO SERVE</Badge>
            )}
            {setLabel && (
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                {setLabel}
              </span>
            )}
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
              Target: {set.targetPoints} pts{set.winByTwo ? ' (Win by 2)' : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#17182C] text-white px-3.5 py-1.5 text-xs font-mono font-bold">
              <Clock className="w-3.5 h-3.5 text-[#C9F34B]" />
              <span className="tabular-nums">{formatDuration(elapsedSeconds)}</span>
              {onToggleTimer && !isCompleted && !readOnly && (
                <button
                  type="button"
                  onClick={onToggleTimer}
                  aria-label={isTimerRunning ? 'Pause match timer' : 'Start match timer'}
                  className="ml-1 w-5 h-5 rounded-full bg-[#C9F34B] text-[#17182C] flex items-center justify-center cursor-pointer"
                >
                  {isTimerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                </button>
              )}
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                aria-label={soundEnabled ? 'Mute tap audio' : 'Enable tap audio'}
                title={soundEnabled ? 'Tap audio ON (click to mute)' : 'Tap audio OFF (click to enable)'}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4 text-[#C9F34B]" /> : <VolumeX className="w-4 h-4 text-white/60" />}
              </button>
            )}
            {headerActions}
          </div>
        </div>

        {/* Title */}
        <div className="mb-5">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-white">
            {title}
          </h2>
          {subtitle && <p className="text-sm text-white/75">{subtitle}</p>}
        </div>

        {/* Big Scoreboard Grid */}
        <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
          {/* Team A Block */}
          <div
            className={cn(
              'md:col-span-5 rounded-[24px] p-4 sm:p-5 bg-white text-[#17182C] border-2 transition-all',
              set.winnerSide === 'A' ? 'border-[#C9F34B] ring-4 ring-[#C9F34B]/40' : 'border-white'
            )}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <TeamAvatar team={teamA} size="md" />
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#2638C7]">
                    Team A
                  </div>
                  <div className="font-display text-2xl font-extrabold uppercase truncate">
                    {teamA.name}
                  </div>
                </div>
              </div>
              {set.winnerSide === 'A' && <Badge variant="lime">WINNER</Badge>}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5 min-w-0 flex-1">
                {activePlayersA.map((p) => (
                  <span
                    key={p.id}
                    className="rounded-full bg-[#E6E1F6] px-2.5 py-1 text-xs font-bold text-[#17182C] break-words"
                  >
                    {p.name}
                  </span>
                ))}
              </div>
              <div className="rounded-2xl bg-[#C9F34B] border-2 border-[#17182C]/15 px-3.5 sm:px-5 py-2 min-w-[70px] sm:min-w-[84px] text-center shadow-inner shrink-0">
                <span className="font-display text-4xl sm:text-6xl font-extrabold tabular-nums text-[#17182C] leading-none">
                  {set.teamAScore}
                </span>
              </div>
            </div>
          </div>

          {/* VS Divider */}
          <div className="md:col-span-1 flex items-center justify-center">
            <div className="w-11 h-11 rounded-full bg-[#F16C50] text-white font-display text-lg font-extrabold flex items-center justify-center shadow-md border-2 border-white">
              VS
            </div>
          </div>

          {/* Team B Block */}
          <div
            className={cn(
              'md:col-span-5 rounded-[24px] p-4 sm:p-5 bg-white text-[#17182C] border-2 transition-all',
              set.winnerSide === 'B' ? 'border-[#C9F34B] ring-4 ring-[#C9F34B]/40' : 'border-white'
            )}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <TeamAvatar team={teamB} size="md" />
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F16C50]">
                    Team B
                  </div>
                  <div className="font-display text-2xl font-extrabold uppercase truncate">
                    {teamB.name}
                  </div>
                </div>
              </div>
              {set.winnerSide === 'B' && <Badge variant="lime">WINNER</Badge>}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5 min-w-0 flex-1">
                {activePlayersB.map((p) => (
                  <span
                    key={p.id}
                    className="rounded-full bg-[#E6E1F6] px-2.5 py-1 text-xs font-bold text-[#17182C] break-words"
                  >
                    {p.name}
                  </span>
                ))}
              </div>
              <div className="rounded-2xl bg-[#C9F34B] border-2 border-[#17182C]/15 px-3.5 sm:px-5 py-2 min-w-[70px] sm:min-w-[84px] text-center shadow-inner shrink-0">
                <span className="font-display text-4xl sm:text-6xl font-extrabold tabular-nums text-[#17182C] leading-none">
                  {set.teamBScore}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Courtside Scoring Controls */}
      {!readOnly && (
        <Card className="p-4 sm:p-6 space-y-5">
          {/* Optional Shot Type & Player Attribution */}
          {!isCompleted && (
            <div className="rounded-2xl bg-[#F5F2E8] p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#17182C]/75">
                  <Zap className="w-3.5 h-3.5 text-[#F16C50]" />
                  <span>Shot & Player Tag (Optional before +1)</span>
                </div>
                <span className="text-[11px] text-[#17182C]/60">
                  Recorded only when manually tagged
                </span>
              </div>

              {/* Shot Type Pills */}
              <div className="flex flex-wrap gap-1.5">
                {SHOT_TYPES.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => setSelectedShot(st.value)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-bold transition-all cursor-pointer border',
                      selectedShot === st.value
                        ? 'bg-[#17182C] text-[#C9F34B] border-[#17182C]'
                        : 'bg-white text-[#17182C] border-[#17182C]/10 hover:border-[#2638C7]'
                    )}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Winning Player Attribution */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#2638C7] mr-1">
                    {teamA.name}:
                  </span>
                  {activePlayersA.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setSelectedPlayerId((prev) => (prev === p.id ? '' : p.id))
                      }
                      className={cn(
                        'rounded-full px-2.5 py-1 text-xs font-bold cursor-pointer border transition-all',
                        selectedPlayerId === p.id
                          ? 'bg-[#2638C7] text-white border-[#2638C7]'
                          : 'bg-white text-[#17182C] border-[#17182C]/15 hover:border-[#2638C7]'
                      )}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#F16C50] mr-1">
                    {teamB.name}:
                  </span>
                  {activePlayersB.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setSelectedPlayerId((prev) => (prev === p.id ? '' : p.id))
                      }
                      className={cn(
                        'rounded-full px-2.5 py-1 text-xs font-bold cursor-pointer border transition-all',
                        selectedPlayerId === p.id
                          ? 'bg-[#F16C50] text-white border-[#F16C50]'
                          : 'bg-white text-[#17182C] border-[#17182C]/15 hover:border-[#F16C50]'
                      )}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5-second Cooldown Feedback Bar */}
          {!isCompleted && isCooldownActive && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-[#17182C] text-white px-4 py-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <span className="inline-flex items-center gap-1.5 text-[#C9F34B]">
                  <Lock className="w-3.5 h-3.5" />
                  Point recorded! Scoring locked for {cooldownSeconds}s to prevent double-taps
                </span>
                <span className="font-mono tabular-nums text-[#C9F34B]">{cooldownSeconds}s</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#C9F34B] transition-[width] duration-100 ease-linear"
                  style={{ width: `${cooldownPct}%` }}
                />
              </div>
            </div>
          )}

          {/* TWO HUGE COURTSIDE +1 BUTTONS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Button
              variant="primary"
              size="xl"
              disabled={isCompleted || isCooldownActive}
              onClick={() => handleScoreClick('A')}
              className="py-5 sm:py-6 text-lg sm:text-2xl font-display uppercase tracking-wide shadow-lg shadow-[#2638C7]/25 whitespace-normal text-center"
            >
              {isCooldownActive && !isCompleted ? (
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-5 h-5" />
                  <span>Wait {cooldownSeconds}s</span>
                </span>
              ) : (
                <span className="break-words">+1 {teamA.name}</span>
              )}
            </Button>
            <Button
              variant="coral"
              size="xl"
              disabled={isCompleted || isCooldownActive}
              onClick={() => handleScoreClick('B')}
              className="py-5 sm:py-6 text-lg sm:text-2xl font-display uppercase tracking-wide shadow-lg shadow-[#F16C50]/25 whitespace-normal text-center"
            >
              {isCooldownActive && !isCompleted ? (
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-5 h-5" />
                  <span>Wait {cooldownSeconds}s</span>
                </span>
              ) : (
                <span className="break-words">+1 {teamB.name}</span>
              )}
            </Button>
          </div>

          {/* Secondary Utility Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#17182C]/10">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  clearCooldown();
                  onUndo();
                }}
                disabled={set.events.length === 0}
              >
                <Undo2 className="w-4 h-4" />
                <span>Undo Last Point</span>
              </Button>
              <Button variant="outline" size="sm" onClick={openPairModal} disabled={isCompleted}>
                <Users className="w-4 h-4" />
                <span>Change Doubles Pair</span>
              </Button>
              <Button variant="outline" size="sm" onClick={openCorrectionModal}>
                <Edit3 className="w-4 h-4" />
                <span>Manual Correction</span>
              </Button>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowResetConfirm(true)}
              className="text-red-600 hover:bg-red-50"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Set</span>
            </Button>
          </div>
        </Card>
      )}

      {/* Match Event Log */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#2638C7]" />
            <h3 className="font-display text-lg font-extrabold uppercase">
              Point-by-Point Event Log
            </h3>
          </div>
          <span className="text-xs font-bold text-[#17182C]/60">
            {set.events.length} {set.events.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        {recentEvents.length === 0 ? (
          <p className="text-sm text-[#17182C]/60 py-4 text-center bg-[#F5F2E8] rounded-2xl">
            No points scored yet. Tap +1 {teamA.name} or +1 {teamB.name} to begin!
          </p>
        ) : (
          <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
            {recentEvents.map((evt, index) => {
              const playerName = evt.playerId ? playerMap.get(evt.playerId)?.name : undefined;
              const scoringName = evt.scoringTeam === 'A' ? teamA.name : teamB.name;
              const shotLabel = SHOT_TYPES.find((s) => s.value === evt.shotType)?.label;

              return (
                <div
                  key={evt.id}
                  className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 rounded-2xl bg-[#F5F2E8] px-3.5 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                    <span className="font-mono font-bold text-[#17182C]/45 shrink-0">
                      #{recentEvents.length - index}
                    </span>
                    {evt.type === 'point' ? (
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={cn(
                            'font-extrabold',
                            evt.scoringTeam === 'A' ? 'text-[#2638C7]' : 'text-[#F16C50]'
                          )}
                        >
                          +1 {scoringName}
                        </span>
                        {shotLabel && evt.shotType !== 'other' && (
                          <span className="rounded-full bg-[#C9F34B] px-2 py-0.5 text-[10px] font-bold text-[#17182C]">
                            {shotLabel}
                          </span>
                        )}
                        {playerName && (
                          <span className="font-semibold text-[#17182C]/80">
                            by {playerName}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="font-semibold text-[#17182C]/80 break-words">
                        {evt.note || 'Score updated'}
                      </span>
                    )}
                  </div>
                  <div className="font-mono font-extrabold text-[#17182C] shrink-0 bg-white px-2.5 py-1 rounded-full border border-[#17182C]/10">
                    {evt.scoreAfterA} - {evt.scoreAfterB}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Change Doubles Pair Modal */}
      <Modal
        open={showPairModal}
        onClose={() => setShowPairModal(false)}
        title="Change Active Doubles Pair"
        subtitle="Select two distinct players from each team currently on court."
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-2.5">
            <div className="text-xs font-extrabold uppercase text-[#2638C7]">
              {teamA.name} Pair
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[0, 1].map((slot) => (
                <select
                  key={slot}
                  value={draftPairA[slot]}
                  onChange={(e) => {
                    const next = [...draftPairA] as [string, string];
                    next[slot] = e.target.value;
                    setDraftPairA(next);
                    setPairError('');
                  }}
                  className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-sm font-semibold"
                >
                  {teamA.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-2.5">
            <div className="text-xs font-extrabold uppercase text-[#F16C50]">
              {teamB.name} Pair
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[0, 1].map((slot) => (
                <select
                  key={slot}
                  value={draftPairB[slot]}
                  onChange={(e) => {
                    const next = [...draftPairB] as [string, string];
                    next[slot] = e.target.value;
                    setDraftPairB(next);
                    setPairError('');
                  }}
                  className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-sm font-semibold"
                >
                  {teamB.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </div>

          {pairError && (
            <p className="text-xs font-bold text-red-600 bg-red-50 px-3 py-2 rounded-xl">
              {pairError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowPairModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={savePairs}>
              Update Pairs
            </Button>
          </div>
        </div>
      </Modal>

      {/* Manual Score Correction Modal */}
      <Modal
        open={showCorrectionModal}
        onClose={() => setShowCorrectionModal(false)}
        title="Manual Score Correction"
        subtitle="Adjust the current set score directly. An audit note is saved in the event log."
      >
        <form onSubmit={saveCorrection} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#2638C7] mb-1">
                {teamA.name} Score
              </label>
              <input
                type="number"
                min={0}
                value={corrA}
                onChange={(e) => setCorrA(e.target.value)}
                className="w-full rounded-2xl border-2 border-[#17182C]/15 px-4 py-2.5 font-display text-2xl font-extrabold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#F16C50] mb-1">
                {teamB.name} Score
              </label>
              <input
                type="number"
                min={0}
                value={corrB}
                onChange={(e) => setCorrB(e.target.value)}
                className="w-full rounded-2xl border-2 border-[#17182C]/15 px-4 py-2.5 font-display text-2xl font-extrabold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#17182C]/70 mb-1">
              Correction Note (optional)
            </label>
            <input
              type="text"
              placeholder="e.g., Umpire overrule on line call"
              value={corrNote}
              onChange={(e) => setCorrNote(e.target.value)}
              className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={corrComplete}
              onChange={(e) => setCorrComplete(e.target.checked)}
              className="w-4 h-4 accent-[#2638C7]"
            />
            <span>Mark this set as completed after applying</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowCorrectionModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Apply Score
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reset Set Confirmation */}
      <ConfirmDialog
        open={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={() => {
          clearCooldown();
          onResetSet();
        }}
        title="Reset Set Score?"
        description="This will clear all recorded point events in this set and reset both teams back to 0 - 0."
        confirmLabel="Yes, Reset Set"
      />
    </div>
  );
}
