'use client';

import React, { useState } from 'react';
import { Fixture, Team, TeamLogoPreset, Tournament } from '@/types';
import type { ParsedTeamRoster } from '@/app/api/ai/parse-team/route';
import { createMatchSet } from '@/lib/scoring/engine';
import { recomputeFixtureTotals } from '@/lib/tournament/fixtures';
import { compressImageForVision } from '@/lib/utils/image';
import { generateId } from '@/lib/utils/id';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { TeamLogoUploader } from '@/components/ui/TeamLogoUploader';
import { cn } from '@/lib/utils/cn';
import { Crown, Loader2, Minus, Plus, Settings2, Sparkles, UserPlus, Users, X } from 'lucide-react';

const TEAM_COLORS = [
  '#2638C7',
  '#F16C50',
  '#17182C',
  '#10B981',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#0EA5E9',
];

const LOGO_PRESETS: Array<{ value: TeamLogoPreset; label: string }> = [
  { value: 'shuttle', label: 'Shuttle' },
  { value: 'lightning', label: 'Bolt' },
  { value: 'crown', label: 'Crown' },
  { value: 'flame', label: 'Flame' },
  { value: 'shield', label: 'Shield' },
  { value: 'star', label: 'Star' },
  { value: 'rocket', label: 'Rocket' },
];

function syncFixtureSets(
  fixture: Fixture,
  teamMap: Map<string, Team>,
  targetSetsCount: number,
  targetPoints: number,
  winByTwo: boolean
): Fixture {
  const teamA = teamMap.get(fixture.teamAId);
  const teamB = teamMap.get(fixture.teamBId);
  if (!teamA || !teamB) return fixture;

  const validAIds = new Set(teamA.players.map((p) => p.id));
  const validBIds = new Set(teamB.players.map((p) => p.id));

  const fixPair = (pair: [string, string], validIds: Set<string>, team: Team): [string, string] => {
    const p0 = validIds.has(pair[0]) ? pair[0] : team.players[0]?.id ?? '';
    const p1Candidate = validIds.has(pair[1]) && pair[1] !== p0
      ? pair[1]
      : team.players.find((p) => p.id !== p0)?.id ?? '';
    return [p0, p1Candidate];
  };

  let nextSets = fixture.sets.map((s) => {
    if (s.status === 'upcoming') {
      return {
        ...s,
        targetPoints,
        winByTwo,
        teamAPairIds: fixPair(s.teamAPairIds, validAIds, teamA),
        teamBPairIds: fixPair(s.teamBPairIds, validBIds, teamB),
      };
    }
    return s;
  });

  if (fixture.status !== 'completed') {
    while (nextSets.length < targetSetsCount) {
      nextSets.push(
        createMatchSet({
          setNumber: nextSets.length + 1,
          targetPoints,
          winByTwo,
          teamAPairIds: [teamA.players[0]?.id ?? '', teamA.players[1]?.id ?? ''],
          teamBPairIds: [teamB.players[0]?.id ?? '', teamB.players[1]?.id ?? ''],
          status: 'upcoming',
        })
      );
    }
    if (nextSets.length > targetSetsCount) {
      // Remove only trailing upcoming sets so live/completed scores are never lost
      const trimmed = [...nextSets];
      while (
        trimmed.length > targetSetsCount &&
        trimmed[trimmed.length - 1]?.status === 'upcoming'
      ) {
        trimmed.pop();
      }
      nextSets = trimmed;
    }
  }

  return recomputeFixtureTotals({
    ...fixture,
    sets: nextSets.map((s, idx) => ({ ...s, setNumber: idx + 1 })),
  });
}

function EditTournamentForm({
  tournament,
  onSave,
  onClose,
}: {
  tournament: Tournament;
  onSave: (updated: Tournament) => Promise<void> | void;
  onClose: () => void;
}) {
  const [section, setSection] = useState<'format' | 'squads'>('format');
  const [setsStr, setSetsStr] = useState(String(tournament.config.setsPerFixture));
  const [finalSetsStr, setFinalSetsStr] = useState(
    String(tournament.config.finalSetsCount || tournament.config.setsPerFixture)
  );
  const [pointsStr, setPointsStr] = useState(String(tournament.config.pointsPerSet));
  const [playersStr, setPlayersStr] = useState(String(tournament.config.playersPerTeam));
  const [winByTwo, setWinByTwo] = useState(tournament.config.winByTwo);
  const [enforceParticipation, setEnforceParticipation] = useState(
    tournament.config.enforceParticipationRule
  );
  const [teams, setTeams] = useState<Team[]>(() =>
    tournament.teams.map((t) => ({
      ...t,
      players: t.players.map((p) => ({ ...p })),
    }))
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [scanningTeamId, setScanningTeamId] = useState<string | null>(null);
  const [teamScanMsg, setTeamScanMsg] = useState<Record<string, { ok?: string; err?: string }>>({});

  const handleScanTeamPhoto = async (teamId: string, teamName: string, file: File | undefined) => {
    if (!file) return;
    setTeamScanMsg((prev) => ({ ...prev, [teamId]: {} }));
    setScanningTeamId(teamId);
    try {
      const imageDataUrl = await compressImageForVision(file);
      const res = await fetch('/api/ai/parse-team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl, teamNameHint: teamName }),
      });
      const data = (await res.json()) as ParsedTeamRoster & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Failed to scan team photo (${res.status})`);
      }
      const nextPlayers = data.players.map((p, idx) => ({
        id: generateId('plr'),
        name: p.name,
        isCaptain: p.isCaptain || (!data.players.some((x) => x.isCaptain) && idx === 0),
        isDefaultSubstitute: p.isSubstitute,
      }));
      setTeams((prev) =>
        prev.map((tm) => (tm.id === teamId ? { ...tm, players: nextPlayers } : tm))
      );
      setTeamScanMsg((prev) => ({
        ...prev,
        [teamId]: { ok: `Imported ${nextPlayers.length} players from photo!` },
      }));
    } catch (err) {
      setTeamScanMsg((prev) => ({
        ...prev,
        [teamId]: { err: err instanceof Error ? err.message : 'Could not scan team photo.' },
      }));
    } finally {
      setScanningTeamId(null);
    }
  };

  const stepValue = (
    current: string,
    setter: (v: string) => void,
    delta: number,
    min: number,
    max: number
  ) => {
    const parsed = Number.parseInt(current, 10);
    const base = Number.isNaN(parsed) ? min : parsed;
    setter(String(Math.min(max, Math.max(min, base + delta))));
  };

  const applyTargetSquadSize = () => {
    const parsed = Number.parseInt(playersStr, 10);
    if (Number.isNaN(parsed) || parsed < 2 || parsed > 12) {
      setError('Players per team must be between 2 and 12.');
      return;
    }
    setError('');
    setTeams((prev) =>
      prev.map((t) => {
        const nextPlayers = [...t.players];
        while (nextPlayers.length < parsed) {
          nextPlayers.push({
            id: generateId('plr'),
            name: `Player ${nextPlayers.length + 1}`,
          });
        }
        if (nextPlayers.length > parsed) {
          nextPlayers.length = parsed;
        }
        return { ...t, players: nextPlayers };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const nextSets = Number.parseInt(setsStr, 10);
    const nextFinalSets = Number.parseInt(finalSetsStr, 10);
    const nextPoints = Number.parseInt(pointsStr, 10);
    const nextPlayersPerTeam = Number.parseInt(playersStr, 10);

    if (Number.isNaN(nextSets) || nextSets < 1 || nextSets > 7) {
      setError('Sets per fixture must be between 1 and 7.');
      return;
    }
    if (Number.isNaN(nextFinalSets) || nextFinalSets < 1 || nextFinalSets > 7) {
      setError('Final sets count must be between 1 and 7.');
      return;
    }
    if (Number.isNaN(nextPoints) || nextPoints < 1 || nextPoints > 50) {
      setError('Points per set must be between 1 and 50.');
      return;
    }
    if (Number.isNaN(nextPlayersPerTeam) || nextPlayersPerTeam < 2 || nextPlayersPerTeam > 12) {
      setError('Players per team must be between 2 and 12.');
      return;
    }

    const seenNames = new Set<string>();
    const cleanTeams: Team[] = [];
    for (const t of teams) {
      const cleanName = t.name.trim();
      if (!cleanName) {
        setError('Every team must have a name.');
        setSection('squads');
        return;
      }
      if (seenNames.has(cleanName.toLowerCase())) {
        setError(`Duplicate team name: "${cleanName}".`);
        setSection('squads');
        return;
      }
      seenNames.add(cleanName.toLowerCase());

      const validPlayers = t.players
        .map((p) => ({ ...p, name: p.name.trim() }))
        .filter((p) => p.name.length > 0);
      if (validPlayers.length < 2) {
        setError(`Team "${cleanName}" needs at least 2 named players.`);
        setSection('squads');
        return;
      }
      cleanTeams.push({ ...t, name: cleanName, players: validPlayers });
    }

    const teamMap = new Map(cleanTeams.map((t) => [t.id, t]));
    const updatedFixtures = tournament.fixtures.map((f) =>
      syncFixtureSets(f, teamMap, nextSets, nextPoints, winByTwo)
    );
    const updatedFinal = tournament.finalFixture
      ? syncFixtureSets(tournament.finalFixture, teamMap, nextFinalSets, nextPoints, winByTwo)
      : null;

    const updated: Tournament = {
      ...tournament,
      config: {
        ...tournament.config,
        numberOfTeams: cleanTeams.length,
        playersPerTeam: nextPlayersPerTeam,
        setsPerFixture: nextSets,
        finalSetsCount: nextFinalSets,
        pointsPerSet: nextPoints,
        winByTwo,
        enforceParticipationRule: enforceParticipation,
      },
      teams: cleanTeams,
      fixtures: updatedFixtures,
      finalFixture: updatedFinal,
    };

    try {
      setSaving(true);
      await onSave(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-full bg-[#F5F2E8] p-1 border border-[#17182C]/10 w-fit">
        <button
          type="button"
          onClick={() => setSection('format')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition-all',
            section === 'format' ? 'bg-[#2638C7] text-white' : 'text-[#17182C]/70'
          )}
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>Sets &amp; Rules</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('squads')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition-all',
            section === 'squads' ? 'bg-[#2638C7] text-white' : 'text-[#17182C]/70'
          )}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Teams &amp; Players ({teams.length})</span>
        </button>
      </div>

      {section === 'format' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-[#F5F2E8] p-3.5 space-y-1.5">
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70">
                Sets per League Match
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepValue(setsStr, setSetsStr, -1, 1, 7)}
                  aria-label="Decrease sets"
                  className="w-9 h-9 rounded-xl bg-white border border-[#17182C]/15 flex items-center justify-center cursor-pointer hover:border-[#2638C7]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={setsStr}
                  onChange={(e) => setSetsStr(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-center text-base font-extrabold"
                />
                <button
                  type="button"
                  onClick={() => stepValue(setsStr, setSetsStr, 1, 1, 7)}
                  aria-label="Increase sets"
                  className="w-9 h-9 rounded-xl bg-white border border-[#17182C]/15 flex items-center justify-center cursor-pointer hover:border-[#2638C7]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F5F2E8] p-3.5 space-y-1.5">
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70">
                Sets in Grand Final
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepValue(finalSetsStr, setFinalSetsStr, -1, 1, 7)}
                  aria-label="Decrease final sets"
                  className="w-9 h-9 rounded-xl bg-white border border-[#17182C]/15 flex items-center justify-center cursor-pointer hover:border-[#2638C7]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={finalSetsStr}
                  onChange={(e) => setFinalSetsStr(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-center text-base font-extrabold"
                />
                <button
                  type="button"
                  onClick={() => stepValue(finalSetsStr, setFinalSetsStr, 1, 1, 7)}
                  aria-label="Increase final sets"
                  className="w-9 h-9 rounded-xl bg-white border border-[#17182C]/15 flex items-center justify-center cursor-pointer hover:border-[#2638C7]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F5F2E8] p-3.5 space-y-1.5">
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70">
                Players per Team
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepValue(playersStr, setPlayersStr, -1, 2, 12)}
                  aria-label="Decrease players per team"
                  className="w-9 h-9 rounded-xl bg-white border border-[#17182C]/15 flex items-center justify-center cursor-pointer hover:border-[#2638C7]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={playersStr}
                  onChange={(e) => setPlayersStr(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-center text-base font-extrabold"
                />
                <button
                  type="button"
                  onClick={() => stepValue(playersStr, setPlayersStr, 1, 2, 12)}
                  aria-label="Increase players per team"
                  className="w-9 h-9 rounded-xl bg-white border border-[#17182C]/15 flex items-center justify-center cursor-pointer hover:border-[#2638C7]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={applyTargetSquadSize}
                className="text-[11px] font-extrabold text-[#2638C7] hover:underline cursor-pointer"
              >
                Apply {playersStr || '—'} player slots to all teams
              </button>
            </div>

            <div className="rounded-2xl bg-[#F5F2E8] p-3.5 space-y-1.5">
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70">
                Points per Set
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={pointsStr}
                onChange={(e) => setPointsStr(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3.5 py-2 text-center text-base font-extrabold"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={enforceParticipation}
                onChange={(e) => setEnforceParticipation(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#2638C7] shrink-0"
              />
              <span>Enforce full-squad participation rule across sets</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={winByTwo}
                onChange={(e) => setWinByTwo(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#2638C7] shrink-0"
              />
              <span>Require 2-point lead at deuce (Win by 2)</span>
            </label>
          </div>

          <p className="rounded-xl bg-[#E6E1F6] px-3.5 py-2.5 text-[11px] font-bold text-[#17182C]/80">
            Upcoming fixtures and unstarted sets will automatically update to match your new set
            count and target points. Already scored sets are preserved safely.
          </p>
        </div>
      )}

      {section === 'squads' && (
        <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
          {teams.map((team, tIdx) => (
            <div
              key={team.id}
              className="rounded-2xl bg-[#F5F2E8] p-3.5 sm:p-4 space-y-3 border border-[#17182C]/10"
            >
              <div className="flex items-center gap-2.5">
                <TeamAvatar team={team} size="sm" />
                <input
                  type="text"
                  value={team.name}
                  onChange={(e) =>
                    setTeams((prev) =>
                      prev.map((tm) =>
                        tm.id === team.id ? { ...tm, name: e.target.value } : tm
                      )
                    )
                  }
                  placeholder={`Team ${tIdx + 1} Name`}
                  className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-1.5 text-sm font-extrabold"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {TEAM_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        setTeams((prev) =>
                          prev.map((tm) => (tm.id === team.id ? { ...tm, color: col } : tm))
                        )
                      }
                      className={cn(
                        'w-5 h-5 rounded-full border-2 cursor-pointer',
                        team.color === col ? 'border-[#17182C] scale-110' : 'border-white'
                      )}
                      style={{ backgroundColor: col }}
                      aria-label={`Color ${col}`}
                    />
                  ))}
                </div>
                <select
                  value={team.logoPreset || 'shuttle'}
                  onChange={(e) =>
                    setTeams((prev) =>
                      prev.map((tm) =>
                        tm.id === team.id
                          ? {
                              ...tm,
                              logoPreset: e.target.value as TeamLogoPreset,
                              logoDataUrl: undefined,
                            }
                          : tm
                      )
                    )
                  }
                  className="rounded-lg bg-white border border-[#17182C]/15 px-2 py-1 text-xs font-bold"
                >
                  {LOGO_PRESETS.map((lp) => (
                    <option key={lp.value} value={lp.value}>
                      Icon: {lp.label}
                    </option>
                  ))}
                </select>
              </div>

              <TeamLogoUploader
                teamName={team.name}
                color={team.color}
                logoPreset={team.logoPreset}
                logoDataUrl={team.logoDataUrl}
                onChangeLogo={(logoDataUrl) =>
                  setTeams((prev) =>
                    prev.map((tm) => (tm.id === team.id ? { ...tm, logoDataUrl } : tm))
                  )
                }
              />

              <div className="flex flex-wrap items-center gap-2">
                <label
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold cursor-pointer transition-all',
                    scanningTeamId === team.id
                      ? 'bg-[#2638C7]/70 text-white cursor-wait'
                      : 'bg-[#2638C7] text-white hover:bg-[#1e2ea6]'
                  )}
                >
                  {scanningTeamId === team.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#C9F34B]" />
                  )}
                  <span>
                    {scanningTeamId === team.id
                      ? 'Scanning Team Photo...'
                      : 'Scan Team Photo with AI'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={scanningTeamId === team.id}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleScanTeamPhoto(team.id, team.name, f);
                    }}
                  />
                </label>
                {teamScanMsg[team.id]?.ok && (
                  <span className="text-[11px] font-extrabold text-emerald-700">
                    ✓ {teamScanMsg[team.id].ok}
                  </span>
                )}
                {teamScanMsg[team.id]?.err && (
                  <span className="text-[11px] font-bold text-red-600">
                    {teamScanMsg[team.id].err}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#17182C]/60">
                  <span>Squad ({team.players.length} players)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setTeams((prev) =>
                        prev.map((tm) =>
                          tm.id === team.id
                            ? {
                                ...tm,
                                players: [
                                  ...tm.players,
                                  {
                                    id: generateId('plr'),
                                    name: `Player ${tm.players.length + 1}`,
                                  },
                                ],
                              }
                            : tm
                        )
                      )
                    }
                    className="inline-flex items-center gap-1 text-[#2638C7] hover:underline cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add Player</span>
                  </button>
                </div>

                {team.players.map((p, pIdx) => (
                  <div key={p.id} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={p.name}
                      onChange={(e) =>
                        setTeams((prev) =>
                          prev.map((tm) =>
                            tm.id === team.id
                              ? {
                                  ...tm,
                                  players: tm.players.map((pl) =>
                                    pl.id === p.id ? { ...pl, name: e.target.value } : pl
                                  ),
                                }
                              : tm
                          )
                        )
                      }
                      placeholder={`Player ${pIdx + 1}`}
                      className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-1.5 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      title="Set Captain"
                      onClick={() =>
                        setTeams((prev) =>
                          prev.map((tm) =>
                            tm.id === team.id
                              ? {
                                  ...tm,
                                  players: tm.players.map((pl) => ({
                                    ...pl,
                                    isCaptain: pl.id === p.id,
                                  })),
                                }
                              : tm
                          )
                        )
                      }
                      className={cn(
                        'w-7 h-7 rounded-full flex items-center justify-center border cursor-pointer shrink-0',
                        p.isCaptain
                          ? 'bg-[#C9F34B] text-[#17182C] border-[#17182C]/20'
                          : 'bg-white text-[#17182C]/35 border-[#17182C]/10'
                      )}
                    >
                      <Crown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Toggle Substitute"
                      onClick={() =>
                        setTeams((prev) =>
                          prev.map((tm) =>
                            tm.id === team.id
                              ? {
                                  ...tm,
                                  players: tm.players.map((pl) =>
                                    pl.id === p.id
                                      ? { ...pl, isDefaultSubstitute: !pl.isDefaultSubstitute }
                                      : pl
                                  ),
                                }
                              : tm
                          )
                        )
                      }
                      className={cn(
                        'px-2 h-7 rounded-full text-[10px] font-extrabold border cursor-pointer shrink-0',
                        p.isDefaultSubstitute
                          ? 'bg-[#F16C50] text-white border-[#F16C50]'
                          : 'bg-white text-[#17182C]/50 border-[#17182C]/10'
                      )}
                    >
                      SUB
                    </button>
                    {team.players.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setTeams((prev) =>
                            prev.map((tm) =>
                              tm.id === team.id
                                ? {
                                    ...tm,
                                    players: tm.players.filter((pl) => pl.id !== p.id),
                                  }
                                : tm
                            )
                          )
                        }
                        aria-label="Remove player"
                        className="w-7 h-7 rounded-full bg-white text-red-600 flex items-center justify-center border border-[#17182C]/10 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-bold text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#17182C]/10">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save Tournament Changes'}
        </Button>
      </div>
    </form>
  );
}

export function EditTournamentModal({
  open,
  onClose,
  tournament,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  tournament: Tournament;
  onSave: (updated: Tournament) => Promise<void> | void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Squads & Format"
      subtitle="Update sets per match, players per team, rosters, or logos anytime."
      maxWidth="max-w-2xl"
    >
      {open && (
        <EditTournamentForm
          key={`${tournament.id}-${tournament.updatedAt}`}
          tournament={tournament}
          onSave={onSave}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
