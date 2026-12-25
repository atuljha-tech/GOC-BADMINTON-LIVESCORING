'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useGocData } from '@/lib/storage/context';
import { useAuth } from '@/components/auth/AuthGate';
import { generateId } from '@/lib/utils/id';
import { formatDate, formatDuration, todayISO } from '@/lib/utils/format';
import { createMatchSet } from '@/lib/scoring/engine';
import { IndividualMatch, Player, Team } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { TeamLogoUploader } from '@/components/ui/TeamLogoUploader';
import { Plus, Swords, Trash2, UserPlus, X } from 'lucide-react';

interface TeamDraft {
  name: string;
  color: string;
  logoDataUrl?: string;
  players: Player[];
  pairIds: [string, string];
}

function createInitialDraft(defaultName: string, color: string): TeamDraft {
  const p1: Player = { id: generateId('plr'), name: '' };
  const p2: Player = { id: generateId('plr'), name: '' };
  return {
    name: defaultName,
    color,
    logoDataUrl: undefined,
    players: [p1, p2],
    pairIds: [p1.id, p2.id],
  };
}

function IndividualMatchesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isScorer } = useAuth();
  const { isHydrated, individualMatches, settings, saveIndividualMatch, deleteIndividualMatch } =
    useGocData();

  const [showCreate, setShowCreate] = useState(() => isScorer && searchParams.get('new') === '1');
  const [matchName, setMatchName] = useState('');
  const [matchDate, setMatchDate] = useState(todayISO());
  const [customTargetPoints, setCustomTargetPoints] = useState<number | null>(null);
  const [customWinByTwo, setCustomWinByTwo] = useState<boolean | null>(null);
  const targetPoints = customTargetPoints ?? settings.defaultPointsPerSet;
  const winByTwo = customWinByTwo ?? settings.defaultWinByTwo;

  const [teamA, setTeamA] = useState<TeamDraft>(() => createInitialDraft('Team A', '#2638C7'));
  const [teamB, setTeamB] = useState<TeamDraft>(() => createInitialDraft('Team B', '#F16C50'));
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const updateTeamPlayer = (
    setter: React.Dispatch<React.SetStateAction<TeamDraft>>,
    playerId: string,
    name: string
  ) => {
    setter((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === playerId ? { ...p, name } : p)),
    }));
  };

  const addTeamPlayer = (setter: React.Dispatch<React.SetStateAction<TeamDraft>>) => {
    setter((prev) => ({
      ...prev,
      players: [...prev.players, { id: generateId('plr'), name: '' }],
    }));
  };

  const removeTeamPlayer = (
    setter: React.Dispatch<React.SetStateAction<TeamDraft>>,
    playerId: string
  ) => {
    setter((prev) => {
      if (prev.players.length <= 2) return prev;
      const nextPlayers = prev.players.filter((p) => p.id !== playerId);
      const nextPair: [string, string] = [
        nextPlayers.some((p) => p.id === prev.pairIds[0]) ? prev.pairIds[0] : nextPlayers[0].id,
        nextPlayers.some((p) => p.id === prev.pairIds[1])
          ? prev.pairIds[1]
          : nextPlayers[1]?.id ?? nextPlayers[0].id,
      ];
      return { ...prev, players: nextPlayers, pairIds: nextPair };
    });
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanAPlayers = teamA.players.map((p) => ({ ...p, name: p.name.trim() })).filter((p) => p.name);
    const cleanBPlayers = teamB.players.map((p) => ({ ...p, name: p.name.trim() })).filter((p) => p.name);

    if (!teamA.name.trim() || !teamB.name.trim()) {
      setError('Both Team A and Team B names are required.');
      return;
    }
    if (cleanAPlayers.length < 2 || cleanBPlayers.length < 2) {
      setError('Each team needs at least 2 named players to form a doubles pair.');
      return;
    }
    if (
      teamA.pairIds[0] === teamA.pairIds[1] ||
      !cleanAPlayers.some((p) => p.id === teamA.pairIds[0]) ||
      !cleanAPlayers.some((p) => p.id === teamA.pairIds[1])
    ) {
      setError(`Please select 2 distinct named players for ${teamA.name}'s doubles pair.`);
      return;
    }
    if (
      teamB.pairIds[0] === teamB.pairIds[1] ||
      !cleanBPlayers.some((p) => p.id === teamB.pairIds[0]) ||
      !cleanBPlayers.some((p) => p.id === teamB.pairIds[1])
    ) {
      setError(`Please select 2 distinct named players for ${teamB.name}'s doubles pair.`);
      return;
    }
    if (targetPoints < 1) {
      setError('Target score must be at least 1 point.');
      return;
    }

    const now = new Date().toISOString();
    const builtA: Team = {
      id: generateId('team'),
      name: teamA.name.trim(),
      color: teamA.color,
      logoPreset: 'shuttle',
      logoDataUrl: teamA.logoDataUrl,
      players: cleanAPlayers,
    };
    const builtB: Team = {
      id: generateId('team'),
      name: teamB.name.trim(),
      color: teamB.color,
      logoPreset: 'lightning',
      logoDataUrl: teamB.logoDataUrl,
      players: cleanBPlayers,
    };

    const newMatch: IndividualMatch = {
      id: generateId('match'),
      name: matchName.trim() || `${builtA.name} vs ${builtB.name}`,
      date: matchDate || todayISO(),
      createdAt: now,
      updatedAt: now,
      teamA: builtA,
      teamB: builtB,
      targetPoints,
      winByTwo,
      status: 'live',
      set: createMatchSet({
        setNumber: 1,
        targetPoints,
        winByTwo,
        teamAPairIds: teamA.pairIds,
        teamBPairIds: teamB.pairIds,
        status: 'live',
      }),
      winnerSide: null,
      elapsedSeconds: 0,
      isTimerRunning: true,
      lastTimerStartedAt: now,
    };

    await saveIndividualMatch(newMatch);
    router.push(`/matches/${newMatch.id}`);
  };

  const renderTeamForm = (
    label: string,
    accentColor: string,
    draft: TeamDraft,
    setter: React.Dispatch<React.SetStateAction<TeamDraft>>
  ) => (
    <div className="rounded-[24px] bg-[#F5F2E8] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xl font-extrabold uppercase" style={{ color: accentColor }}>
          {label}
        </span>
        <input
          type="color"
          value={draft.color}
          onChange={(e) => setter((prev) => ({ ...prev, color: e.target.value }))}
          aria-label={`${label} color`}
          className="w-8 h-8 rounded-full border-2 border-white cursor-pointer"
        />
      </div>

      <div>
        <label className="block text-xs font-bold uppercase text-[#17182C]/70 mb-1">
          Team Name *
        </label>
        <input
          type="text"
          value={draft.name}
          onChange={(e) => setter((prev) => ({ ...prev, name: e.target.value }))}
          placeholder={label}
          className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold"
        />
      </div>

      <TeamLogoUploader
        teamName={draft.name || label}
        color={draft.color}
        logoPreset={label === 'Team A' ? 'shuttle' : 'lightning'}
        logoDataUrl={draft.logoDataUrl}
        onChangeLogo={(logoDataUrl) => setter((prev) => ({ ...prev, logoDataUrl }))}
      />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase text-[#17182C]/70">Players</span>
          <button
            type="button"
            onClick={() => addTeamPlayer(setter)}
            className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2638C7] hover:underline cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Player</span>
          </button>
        </div>
        {draft.players.map((p, idx) => (
          <div key={p.id} className="flex items-center gap-2">
            <input
              type="text"
              value={p.name}
              onChange={(e) => updateTeamPlayer(setter, p.id, e.target.value)}
              placeholder={`Player ${idx + 1} name`}
              className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-sm font-medium"
            />
            {draft.players.length > 2 && (
              <button
                type="button"
                onClick={() => removeTeamPlayer(setter, p.id)}
                aria-label="Remove player"
                className="w-8 h-8 rounded-full bg-white text-red-600 flex items-center justify-center border border-[#17182C]/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="pt-2 border-t border-[#17182C]/10 space-y-2">
        <span className="block text-xs font-bold uppercase text-[#17182C]/70">
          Starting Doubles Pair
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[0, 1].map((slot) => (
            <select
              key={slot}
              value={draft.pairIds[slot]}
              onChange={(e) =>
                setter((prev) => {
                  const nextPair = [...prev.pairIds] as [string, string];
                  nextPair[slot] = e.target.value;
                  return { ...prev, pairIds: nextPair };
                })
              }
              className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-xs font-bold"
            >
              {draft.players.map((p, idx) => (
                <option key={p.id} value={p.id}>
                  {p.name.trim() || `Player ${idx + 1}`}
                </option>
              ))}
            </select>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="blue" className="mb-2">
            STANDALONE SCORING
          </Badge>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-[#17182C] leading-none">
            Individual Matches
          </h1>
          <p className="mt-1.5 text-sm text-[#17182C]/70">
            Create doubles matches, score points courtside, and track player shot winners.
          </p>
        </div>

        {isScorer && (
          <Button
            variant={showCreate ? 'outline' : 'primary'}
            size="lg"
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showCreate ? 'Close Match Builder' : 'New Individual Match'}</span>
          </Button>
        )}
      </div>

      {/* Match Creation Card */}
      {isScorer && showCreate && (
        <Card className="p-5 sm:p-7 border-2 border-[#2638C7]/20">
          <form onSubmit={handleCreateMatch} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold uppercase">
                Setup Quick Doubles Match
              </h2>
              <Badge variant="lime">Target: {targetPoints} pts</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#17182C]/70 mb-1">
                  Match Name (optional)
                </label>
                <input
                  type="text"
                  value={matchName}
                  onChange={(e) => setMatchName(e.target.value)}
                  placeholder="e.g., Friday Night Showdown"
                  className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#17182C]/70 mb-1">
                  Match Date
                </label>
                <input
                  type="date"
                  value={matchDate}
                  onChange={(e) => setMatchDate(e.target.value)}
                  className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#17182C]/70 mb-1">
                  Target Points
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={targetPoints || ''}
                  onChange={(e) =>
                    setCustomTargetPoints(e.target.value === '' ? 0 : Number(e.target.value))
                  }
                  className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#17182C]/80 cursor-pointer">
              <input
                type="checkbox"
                checked={winByTwo}
                onChange={(e) => setCustomWinByTwo(e.target.checked)}
                className="w-4 h-4 accent-[#2638C7]"
              />
              <span>Require 2-point lead at deuce (Win by 2)</span>
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {renderTeamForm('Team A', '#2638C7', teamA, setTeamA)}
              {renderTeamForm('Team B', '#F16C50', teamB, setTeamB)}
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="lime" size="lg">
                <Swords className="w-4 h-4" />
                <span>Start Live Match</span>
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Existing Individual Matches List */}
      {!isHydrated ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="h-36 animate-pulse bg-white/60" />
          <Card className="h-36 animate-pulse bg-white/60" />
        </div>
      ) : individualMatches.length === 0 ? (
        <EmptyState
          title="No Individual Matches Yet"
          description={
            isScorer
              ? 'Create a quick doubles match above to start live courtside scoring.'
              : 'No individual matches have been started yet. Check back once a scorer creates one.'
          }
          action={
            isScorer ? (
              <Button variant="primary" onClick={() => setShowCreate(true)}>
                <Plus className="w-4 h-4" />
                <span>Create First Match</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {individualMatches.map((m) => {
            const winnerTeam =
              m.winnerSide === 'A' ? m.teamA : m.winnerSide === 'B' ? m.teamB : null;
            return (
              <Card key={m.id} interactive className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {m.status === 'live' ? (
                      <Badge variant="live">LIVE</Badge>
                    ) : m.status === 'completed' ? (
                      <Badge variant="lime">{winnerTeam ? `${winnerTeam.name} Won` : 'COMPLETED'}</Badge>
                    ) : (
                      <Badge variant="neutral">UPCOMING</Badge>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#17182C]/60">
                        {formatDate(m.date)} • {formatDuration(m.elapsedSeconds)}
                      </span>
                      {isScorer && (
                        <button
                          type="button"
                          onClick={() => setDeleteId(m.id)}
                          aria-label="Delete match"
                          className="w-7 h-7 rounded-full hover:bg-red-50 text-[#17182C]/45 hover:text-red-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="font-display text-xl font-extrabold uppercase mb-3">{m.name}</h3>

                  <div className="flex items-center justify-between gap-2 sm:gap-3 rounded-2xl bg-[#F5F2E8] p-3">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <TeamAvatar team={m.teamA} size="sm" />
                      <span className="text-sm font-bold truncate">{m.teamA.name}</span>
                    </div>
                    <div className="rounded-xl bg-[#17182C] text-[#C9F34B] px-2.5 sm:px-3 py-1 font-display text-xl sm:text-2xl font-extrabold tabular-nums shrink-0">
                      {m.set.teamAScore} - {m.set.teamBScore}
                    </div>
                    <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
                      <span className="text-sm font-bold truncate text-right">{m.teamB.name}</span>
                      <TeamAvatar team={m.teamB} size="sm" />
                    </div>
                  </div>
                </div>

                <Link href={`/matches/${m.id}`}>
                  <Button
                    variant={m.status === 'live' ? 'primary' : 'outline'}
                    size="sm"
                    fullWidth
                  >
                    <span>
                      {m.status === 'completed'
                        ? isScorer
                          ? 'View Summary & Edit'
                          : 'View Match Summary'
                        : isScorer
                        ? 'Open Live Scoreboard'
                        : 'Watch Live Scoreboard'}
                    </span>
                  </Button>
                </Link>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void deleteIndividualMatch(deleteId);
        }}
        title="Delete Individual Match?"
        description="This permanently removes the match and its point history from Match History."
        confirmLabel="Delete Match"
      />
    </div>
  );
}

export default function IndividualMatchesPage() {
  return (
    <Suspense fallback={<Card className="h-64 animate-pulse bg-white/60" />}>
      <IndividualMatchesContent />
    </Suspense>
  );
}
