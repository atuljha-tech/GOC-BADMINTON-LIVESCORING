'use client';

import React, { useState } from 'react';
import { Fixture, Tournament } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { EditScoreModal } from './EditScoreModal';
import { Edit3 } from 'lucide-react';

export function TournamentHistoryTab({
  tournament,
  onEditFixtureSave,
  readOnly = false,
}: {
  tournament: Tournament;
  onEditFixtureSave: (updatedFixture: Fixture) => void;
  readOnly?: boolean;
}) {
  const [editingFixture, setEditingFixture] = useState<Fixture | null>(null);
  const teamMap = new Map(tournament.teams.map((t) => [t.id, t]));

  const completedFixtures = [
    ...(tournament.finalFixture?.status === 'completed' ? [tournament.finalFixture] : []),
    ...tournament.fixtures.filter((f) => f.status === 'completed').reverse(),
  ];

  if (completedFixtures.length === 0) {
    return (
      <EmptyState
        title="No Completed Fixtures Yet"
        description="Completed league fixtures and the Grand Final will appear here with set breakdowns and editing controls."
      />
    );
  }

  return (
    <div className="space-y-4">
      {completedFixtures.map((fixture) => {
        const teamA = teamMap.get(fixture.teamAId);
        const teamB = teamMap.get(fixture.teamBId);
        if (!teamA || !teamB) return null;

        const playerLookup = new Map([
          ...teamA.players.map((p) => [p.id, p.name] as const),
          ...teamB.players.map((p) => [p.id, p.name] as const),
        ]);

        return (
          <Card key={fixture.id} className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <Badge variant={fixture.stage === 'final' ? 'lime' : 'lavender'}>
                  {fixture.stage === 'final' ? 'GRAND FINAL' : fixture.roundLabel || `Fixture #${fixture.order}`}
                </Badge>
                <span className="font-display text-lg sm:text-xl font-extrabold uppercase break-words">
                  {teamA.name} ({fixture.aggregateScoreA}) vs {teamB.name} ({fixture.aggregateScoreB})
                </span>
              </div>
              {!readOnly && (
                <Button variant="outline" size="sm" onClick={() => setEditingFixture(fixture)}>
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Score</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {fixture.sets.map((s) => (
                <div key={s.id} className="rounded-2xl bg-[#F5F2E8] p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-extrabold">
                    <span>Set {s.setNumber}</span>
                    <span className="rounded-lg bg-[#17182C] text-[#C9F34B] px-2.5 py-0.5 font-mono">
                      {s.teamAScore} - {s.teamBScore}
                    </span>
                  </div>
                  <div className="text-[#17182C]/75">
                    <strong>{teamA.name}:</strong>{' '}
                    {s.teamAPairIds.map((id) => playerLookup.get(id) ?? '—').join(' & ')}
                  </div>
                  <div className="text-[#17182C]/75">
                    <strong>{teamB.name}:</strong>{' '}
                    {s.teamBPairIds.map((id) => playerLookup.get(id) ?? '—').join(' & ')}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        );
      })}

      <EditScoreModal
        open={Boolean(editingFixture)}
        onClose={() => setEditingFixture(null)}
        fixture={editingFixture}
        teamA={editingFixture ? teamMap.get(editingFixture.teamAId) : undefined}
        teamB={editingFixture ? teamMap.get(editingFixture.teamBId) : undefined}
        onSave={onEditFixtureSave}
      />
    </div>
  );
}
