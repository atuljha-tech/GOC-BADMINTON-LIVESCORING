'use client';

import React, { useState } from 'react';
import { Fixture, MatchSet, Team, Tournament } from '@/types';
import { createMatchSet } from '@/lib/scoring/engine';
import { recomputeFixtureTotals } from '@/lib/tournament/fixtures';
import { generateId } from '@/lib/utils/id';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Minus, Play, Plus, Trophy } from 'lucide-react';

interface QuickSetDraft {
  scoreA: string;
  scoreB: string;
  pairA: [string, string];
  pairB: [string, string];
}

function defaultPair(team: Team | undefined, offset = 0): [string, string] {
  if (!team || team.players.length < 2) {
    return [team?.players[0]?.id ?? '', team?.players[1]?.id ?? ''];
  }
  const idx0 = offset % team.players.length;
  const idx1 = (offset + 1) % team.players.length;
  return [team.players[idx0].id, team.players[idx1].id];
}

function AddFixtureForm({
  tournament,
  onAdd,
  onClose,
}: {
  tournament: Tournament;
  onAdd: (fixture: Fixture, openLiveScoring: boolean) => Promise<void> | void;
  onClose: () => void;
}) {
  const teams = tournament.teams;
  const [teamAId, setTeamAId] = useState(teams[0]?.id ?? '');
  const [teamBId, setTeamBId] = useState(teams[1]?.id ?? '');
  const [roundLabel, setRoundLabel] = useState(`Match ${tournament.fixtures.length + 1}`);
  const [setsStr, setSetsStr] = useState(String(tournament.config.setsPerFixture || 3));
  const [pointsStr, setPointsStr] = useState(String(tournament.config.pointsPerSet || 15));
  const [winByTwo, setWinByTwo] = useState(tournament.config.winByTwo);
  const [enterScoresNow, setEnterScoresNow] = useState(false);

  const initialSetsCount = Math.min(7, Math.max(1, tournament.config.setsPerFixture || 3));
  const [quickSets, setQuickSets] = useState<QuickSetDraft[]>(() =>
    Array.from({ length: initialSetsCount }, (_, i) => ({
      scoreA: '0',
      scoreB: '0',
      pairA: defaultPair(teams[0], i * 2),
      pairB: defaultPair(teams[1], i * 2),
    }))
  );

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const teamA = teams.find((t) => t.id === teamAId);
  const teamB = teams.find((t) => t.id === teamBId);

  const syncQuickSetsLength = (nextLen: number) => {
    const clamped = Math.min(7, Math.max(1, nextLen));
    setSetsStr(String(clamped));
    setQuickSets((prev) => {
      const copy = [...prev];
      while (copy.length < clamped) {
        copy.push({
          scoreA: '0',
          scoreB: '0',
          pairA: defaultPair(teamA, copy.length * 2),
          pairB: defaultPair(teamB, copy.length * 2),
        });
      }
      if (copy.length > clamped) copy.length = clamped;
      return copy;
    });
  };

  const handleTeamChange = (side: 'A' | 'B', nextId: string) => {
    const nextTeam = teams.find((t) => t.id === nextId);
    if (side === 'A') {
      setTeamAId(nextId);
      setQuickSets((prev) =>
        prev.map((row, idx) => ({ ...row, pairA: defaultPair(nextTeam, idx * 2) }))
      );
    } else {
      setTeamBId(nextId);
      setQuickSets((prev) =>
        prev.map((row, idx) => ({ ...row, pairB: defaultPair(nextTeam, idx * 2) }))
      );
    }
    setError('');
  };

  const buildAndSubmit = async (openLiveScoring: boolean) => {
    setError('');
    if (!teamA || !teamB) {
      setError('Please select two teams.');
      return;
    }
    if (teamA.id === teamB.id) {
      setError('A team cannot play against itself.');
      return;
    }
    const setsCount = Number.parseInt(setsStr, 10);
    const pointsCount = Number.parseInt(pointsStr, 10);
    if (Number.isNaN(setsCount) || setsCount < 1 || setsCount > 7) {
      setError('Sets per match must be between 1 and 7.');
      return;
    }
    if (Number.isNaN(pointsCount) || pointsCount < 1 || pointsCount > 50) {
      setError('Points per set must be between 1 and 50.');
      return;
    }

    const now = new Date().toISOString();
    let builtSets: MatchSet[] = [];
    let isCompleted = false;

    if (enterScoresNow && !openLiveScoring) {
      // Validate pairs if recording completed scores directly
      for (let i = 0; i < setsCount; i++) {
        const draft = quickSets[i];
        const pA = draft?.pairA ?? defaultPair(teamA, i * 2);
        const pB = draft?.pairB ?? defaultPair(teamB, i * 2);
        if (!pA[0] || !pA[1] || pA[0] === pA[1]) {
          setError(`Set ${i + 1}: select 2 distinct players for ${teamA.name}.`);
          return;
        }
        if (!pB[0] || !pB[1] || pB[0] === pB[1]) {
          setError(`Set ${i + 1}: select 2 distinct players for ${teamB.name}.`);
          return;
        }
        const sA = Math.max(0, Number.parseInt(draft?.scoreA ?? '0', 10) || 0);
        const sB = Math.max(0, Number.parseInt(draft?.scoreB ?? '0', 10) || 0);
        const winnerSide = sA > sB ? 'A' : sB > sA ? 'B' : null;
        builtSets.push({
          id: generateId('set'),
          setNumber: i + 1,
          targetPoints: pointsCount,
          winByTwo,
          teamAPairIds: [...pA] as [string, string],
          teamBPairIds: [...pB] as [string, string],
          teamAParticipantIds: [...pA],
          teamBParticipantIds: [...pB],
          teamAScore: sA,
          teamBScore: sB,
          status: 'completed',
          winnerSide,
          startedAt: now,
          completedAt: now,
          events: [
            {
              id: generateId('evt'),
              type: 'correction',
              timestamp: now,
              teamAPairIds: [...pA] as [string, string],
              teamBPairIds: [...pB] as [string, string],
              scoreAfterA: sA,
              scoreAfterB: sB,
              note: `Manually recorded score (${teamA.name} vs ${teamB.name})`,
            },
          ],
        });
      }
      isCompleted = true;
    } else {
      builtSets = Array.from({ length: setsCount }, (_, idx) =>
        createMatchSet({
          setNumber: idx + 1,
          targetPoints: pointsCount,
          winByTwo,
          teamAPairIds: defaultPair(teamA, idx * 2),
          teamBPairIds: defaultPair(teamB, idx * 2),
          status: 'upcoming',
        })
      );
    }

    const nextFixture = recomputeFixtureTotals({
      id: generateId('fix'),
      order: tournament.fixtures.length + 1,
      stage: 'league',
      roundLabel: roundLabel.trim() || `Match ${tournament.fixtures.length + 1}`,
      teamAId: teamA.id,
      teamBId: teamB.id,
      status: isCompleted ? 'completed' : 'upcoming',
      sets: builtSets,
      aggregateScoreA: 0,
      aggregateScoreB: 0,
      winnerTeamId: null,
      winnerSide: null,
      isTie: false,
      startedAt: isCompleted ? now : undefined,
      completedAt: isCompleted ? now : undefined,
      elapsedSeconds: 0,
    });

    try {
      setSaving(true);
      await onAdd(nextFixture, openLiveScoring);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add match.');
    } finally {
      setSaving(false);
    }
  };

  if (teams.length < 2) {
    return (
      <p className="text-sm font-bold text-[#17182C]/70">
        This tournament needs at least 2 teams before adding a match.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Teams */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-extrabold uppercase text-[#2638C7] mb-1">
            Team A
          </label>
          <select
            value={teamAId}
            onChange={(e) => handleTeamChange('A', e.target.value)}
            className="w-full rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 px-3 py-2.5 text-sm font-extrabold"
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-extrabold uppercase text-[#F16C50] mb-1">
            Team B
          </label>
          <select
            value={teamBId}
            onChange={(e) => handleTeamChange('B', e.target.value)}
            className="w-full rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 px-3 py-2.5 text-sm font-extrabold"
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Label & Match Rules */}
      <div className="rounded-2xl bg-[#F5F2E8] p-3.5 sm:p-4 space-y-3">
        <div>
          <label className="block text-xs font-extrabold uppercase text-[#17182C]/65 mb-1">
            Round / Match Label
          </label>
          <input
            type="text"
            value={roundLabel}
            onChange={(e) => setRoundLabel(e.target.value)}
            placeholder="e.g., Extra Match, Round 4, Decider"
            className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-sm font-bold"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-extrabold uppercase text-[#17182C]/65 mb-1">
              Sets in Match (Tournament Default: {tournament.config.setsPerFixture})
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => syncQuickSetsLength((Number.parseInt(setsStr, 10) || 3) - 1)}
                aria-label="Decrease sets"
                className="w-9 h-9 rounded-xl bg-white border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                min={1}
                max={7}
                value={setsStr}
                onChange={(e) => {
                  const val = e.target.value;
                  setSetsStr(val);
                  const n = Number.parseInt(val, 10);
                  if (!Number.isNaN(n) && n >= 1 && n <= 7) {
                    syncQuickSetsLength(n);
                  }
                }}
                className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-1.5 text-center text-sm font-extrabold"
              />
              <button
                type="button"
                onClick={() => syncQuickSetsLength((Number.parseInt(setsStr, 10) || 3) + 1)}
                aria-label="Increase sets"
                className="w-9 h-9 rounded-xl bg-white border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-extrabold uppercase text-[#17182C]/65 mb-1">
              Points per Set (Default: {tournament.config.pointsPerSet})
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={pointsStr}
              onChange={(e) => setPointsStr(e.target.value)}
              className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-center text-sm font-extrabold"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={winByTwo}
            onChange={(e) => setWinByTwo(e.target.checked)}
            className="w-4 h-4 accent-[#2638C7]"
          />
          <span>Require 2-point lead at deuce (Win by 2)</span>
        </label>
      </div>

      {/* Optional Direct Score Entry */}
      <label className="flex items-start gap-2.5 text-xs sm:text-sm font-bold cursor-pointer rounded-2xl bg-[#E6E1F6]/60 px-3.5 py-2.5 border border-[#2638C7]/15">
        <input
          type="checkbox"
          checked={enterScoresNow}
          onChange={(e) => setEnterScoresNow(e.target.checked)}
          className="w-4 h-4 mt-0.5 accent-[#2638C7] shrink-0"
        />
        <span>
          Already played? Enter final set scores &amp; doubles pairs now (updates Points Table &amp;
          Leaderboards immediately).
        </span>
      </label>

      {enterScoresNow && teamA && teamB && (
        <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
          {quickSets.slice(0, Math.min(7, Math.max(1, Number.parseInt(setsStr, 10) || 1))).map((qs, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-[#F5F2E8] p-3 border border-[#17182C]/10 space-y-2"
            >
              <div className="text-[11px] font-extrabold uppercase text-[#17182C]/70">
                Set {idx + 1}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#2638C7] truncate">
                      {teamA.name}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={qs.scoreA}
                      onChange={(e) =>
                        setQuickSets((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, scoreA: e.target.value } : row
                          )
                        )
                      }
                      className="w-16 rounded-lg bg-white border border-[#17182C]/15 px-2 py-1 text-center font-display text-lg font-extrabold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {[0, 1].map((slot) => (
                      <select
                        key={slot}
                        value={qs.pairA[slot]}
                        onChange={(e) =>
                          setQuickSets((prev) =>
                            prev.map((row, rIdx) => {
                              if (rIdx !== idx) return row;
                              const nextPair = [...row.pairA] as [string, string];
                              nextPair[slot] = e.target.value;
                              return { ...row, pairA: nextPair };
                            })
                          )
                        }
                        className="min-w-0 rounded-lg bg-white border border-[#17182C]/15 px-1.5 py-1 text-[11px] font-semibold"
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

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#F16C50] truncate">
                      {teamB.name}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={qs.scoreB}
                      onChange={(e) =>
                        setQuickSets((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, scoreB: e.target.value } : row
                          )
                        )
                      }
                      className="w-16 rounded-lg bg-white border border-[#17182C]/15 px-2 py-1 text-center font-display text-lg font-extrabold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {[0, 1].map((slot) => (
                      <select
                        key={slot}
                        value={qs.pairB[slot]}
                        onChange={(e) =>
                          setQuickSets((prev) =>
                            prev.map((row, rIdx) => {
                              if (rIdx !== idx) return row;
                              const nextPair = [...row.pairB] as [string, string];
                              nextPair[slot] = e.target.value;
                              return { ...row, pairB: nextPair };
                            })
                          )
                        }
                        className="min-w-0 rounded-lg bg-white border border-[#17182C]/15 px-1.5 py-1 text-[11px] font-semibold"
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
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="rounded-xl bg-[#C9F34B]/35 border border-[#17182C]/10 px-3.5 py-2 text-[11px] font-bold text-[#17182C]">
        All points, player stats, participation %, and doubles pair stats from this match will
        automatically appear in the Points Table &amp; Leaderboards.
      </p>

      {error && (
        <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-bold text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#17182C]/10">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        {enterScoresNow ? (
          <Button
            variant="lime"
            disabled={saving}
            onClick={() => void buildAndSubmit(false)}
          >
            <Trophy className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Result to Leaderboards'}</span>
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => void buildAndSubmit(false)}
            >
              <Plus className="w-4 h-4" />
              <span>Add to Fixtures</span>
            </Button>
            <Button
              variant="primary"
              disabled={saving}
              onClick={() => void buildAndSubmit(true)}
            >
              <Play className="w-4 h-4" />
              <span>{saving ? 'Adding...' : 'Add & Score Live'}</span>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export function AddFixtureModal({
  open,
  onClose,
  tournament,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  tournament: Tournament;
  onAdd: (fixture: Fixture, openLiveScoring: boolean) => Promise<void> | void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Match to Tournament"
      subtitle="Score live using tournament rules or record final scores directly — every stat flows into leaderboards."
      maxWidth="max-w-2xl"
    >
      {open && (
        <AddFixtureForm
          key={`${tournament.id}-${tournament.fixtures.length}`}
          tournament={tournament}
          onAdd={onAdd}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
