'use client';

import React, { useState } from 'react';
import { Fixture, Team } from '@/types';
import { applyManualScoreCorrection } from '@/lib/scoring/engine';
import { recomputeFixtureTotals } from '@/lib/tournament/fixtures';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

function EditScoreForm({
  fixture,
  teamA,
  teamB,
  onSave,
  onClose,
}: {
  fixture: Fixture;
  teamA: Team;
  teamB: Team;
  onSave: (updatedFixture: Fixture) => void;
  onClose: () => void;
}) {
  const [setScores, setSetScores] = useState<Array<{ a: string; b: string }>>(() =>
    fixture.sets.map((s) => ({
      a: String(s.teamAScore),
      b: String(s.teamBScore),
    }))
  );
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedSets = fixture.sets.map((s, idx) => {
      const nextA = Math.max(0, Number.parseInt(setScores[idx]?.a ?? '0', 10) || 0);
      const nextB = Math.max(0, Number.parseInt(setScores[idx]?.b ?? '0', 10) || 0);
      if (nextA === s.teamAScore && nextB === s.teamBScore) {
        return s;
      }
      return applyManualScoreCorrection(s, {
        newScoreA: nextA,
        newScoreB: nextB,
        note: note.trim() || `Organiser score edit (${teamA.name} vs ${teamB.name})`,
        forceComplete: s.status === 'completed' || fixture.status === 'completed',
      });
    });

    const updatedFixture = recomputeFixtureTotals({
      ...fixture,
      sets: updatedSets,
    });
    onSave(updatedFixture);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {fixture.sets.map((s, idx) => (
        <div key={s.id} className="rounded-2xl bg-[#F5F2E8] p-4 space-y-2">
          <div className="text-xs font-extrabold uppercase text-[#17182C]/70">
            Set {s.setNumber}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#2638C7] mb-1">
                {teamA.name}
              </label>
              <input
                type="number"
                min={0}
                value={setScores[idx]?.a ?? '0'}
                onChange={(e) =>
                  setSetScores((prev) =>
                    prev.map((row, rIdx) => (rIdx === idx ? { ...row, a: e.target.value } : row))
                  )
                }
                className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 font-display text-2xl font-extrabold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#F16C50] mb-1">
                {teamB.name}
              </label>
              <input
                type="number"
                min={0}
                value={setScores[idx]?.b ?? '0'}
                onChange={(e) =>
                  setSetScores((prev) =>
                    prev.map((row, rIdx) => (rIdx === idx ? { ...row, b: e.target.value } : row))
                  )
                }
                className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 font-display text-2xl font-extrabold"
              />
            </div>
          </div>
        </div>
      ))}

      <div>
        <label className="block text-xs font-bold uppercase text-[#17182C]/70 mb-1">
          Reason for Edit (optional)
        </label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g., Corrected scorecard typo"
          className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          Save & Recalculate
        </Button>
      </div>
    </form>
  );
}

export function EditScoreModal({
  open,
  onClose,
  fixture,
  teamA,
  teamB,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  fixture: Fixture | null;
  teamA?: Team;
  teamB?: Team;
  onSave: (updatedFixture: Fixture) => void;
}) {
  if (!fixture || !teamA || !teamB) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Fixture Score"
      subtitle={`${teamA.name} vs ${teamB.name} • Standings & leaderboards recalculate automatically.`}
    >
      <EditScoreForm
        key={fixture.id}
        fixture={fixture}
        teamA={teamA}
        teamB={teamB}
        onSave={onSave}
        onClose={onClose}
      />
    </Modal>
  );
}
