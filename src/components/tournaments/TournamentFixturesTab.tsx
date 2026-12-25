'use client';

import React, { useState } from 'react';
import { Fixture, Tournament } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Edit3, Play, Plus, Trash2, Trophy } from 'lucide-react';
import { EditScoreModal } from './EditScoreModal';

export function TournamentFixturesTab({
  tournament,
  onScoreFixture,
  onEditFixtureSave,
  onAddMatchRequest,
  onDeleteFixture,
  readOnly = false,
}: {
  tournament: Tournament;
  onScoreFixture: (fixtureId: string) => void;
  onEditFixtureSave: (updatedFixture: Fixture) => void;
  onAddMatchRequest?: () => void;
  onDeleteFixture?: (fixtureId: string) => void;
  readOnly?: boolean;
}) {
  const [editingFixture, setEditingFixture] = useState<Fixture | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Fixture | null>(null);
  const teamMap = new Map(tournament.teams.map((t) => [t.id, t]));

  const allFixtures = [
    ...tournament.fixtures,
    ...(tournament.finalFixture ? [tournament.finalFixture] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">
            Tournament Fixtures
          </h2>
          <p className="text-xs text-[#17182C]/65">
            Each league fixture consists of {tournament.config.setsPerFixture} doubles sets. Both
            teams earn their actual cumulative points scored.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="lavender">{allFixtures.length} Total Fixtures</Badge>
          {!readOnly && onAddMatchRequest && (
            <Button variant="primary" size="sm" onClick={onAddMatchRequest}>
              <Plus className="w-4 h-4" />
              <span>Add Match</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {allFixtures.map((fixture) => {
          const teamA = teamMap.get(fixture.teamAId);
          const teamB = teamMap.get(fixture.teamBId);
          if (!teamA || !teamB) return null;

          const winnerName =
            fixture.winnerSide === 'A'
              ? teamA.name
              : fixture.winnerSide === 'B'
              ? teamB.name
              : fixture.isTie
              ? 'Tied'
              : null;

          return (
            <Card
              key={fixture.id}
              className={
                fixture.stage === 'final'
                  ? 'p-5 border-2 border-[#C9F34B] bg-[#17182C] text-white'
                  : 'p-5'
              }
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  {fixture.stage === 'final' ? (
                    <Badge variant="lime">
                      <Trophy className="w-3.5 h-3.5" />
                      GRAND FINAL
                    </Badge>
                  ) : (
                    <span className="rounded-full bg-[#F5F2E8] text-[#17182C] px-2.5 py-0.5 text-[11px] font-extrabold">
                      #{fixture.order} • {fixture.roundLabel || 'League'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {fixture.status === 'live' ? (
                    <Badge variant="live">LIVE</Badge>
                  ) : fixture.status === 'completed' ? (
                    <Badge variant="lime">COMPLETED</Badge>
                  ) : (
                    <Badge variant="neutral">UPCOMING</Badge>
                  )}
                  {!readOnly && onDeleteFixture && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(fixture)}
                      aria-label="Delete fixture"
                      title="Delete fixture"
                      className={
                        fixture.stage === 'final'
                          ? 'w-7 h-7 rounded-full hover:bg-white/15 text-white/60 hover:text-red-300 flex items-center justify-center cursor-pointer'
                          : 'w-7 h-7 rounded-full hover:bg-red-50 text-[#17182C]/40 hover:text-red-600 flex items-center justify-center cursor-pointer'
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Teams & Aggregate Score */}
              <div className="flex items-center justify-between gap-2 sm:gap-3 my-3">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <TeamAvatar team={teamA} size="sm" />
                  <span className="font-extrabold text-sm truncate">{teamA.name}</span>
                </div>

                <div className="rounded-2xl bg-[#C9F34B] text-[#17182C] px-2.5 sm:px-3.5 py-1.5 font-display text-xl sm:text-2xl font-extrabold tabular-nums shrink-0">
                  {fixture.aggregateScoreA} - {fixture.aggregateScoreB}
                </div>

                <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
                  <span className="font-extrabold text-sm truncate text-right">{teamB.name}</span>
                  <TeamAvatar team={teamB} size="sm" />
                </div>
              </div>

              {/* Set-by-set pills */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-current/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  {fixture.sets.map((s) => (
                    <span
                      key={s.id}
                      className="rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-bold"
                    >
                      Set {s.setNumber}: {s.teamAScore}-{s.teamBScore}
                    </span>
                  ))}
                  {winnerName && (
                    <span className="text-[11px] font-extrabold text-[#2638C7]">
                      {fixture.stage === 'final' ? '' : `• ${winnerName}`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {!readOnly && fixture.status !== 'upcoming' && (
                    <Button
                      variant="outline"
                      size="sm"
                      className={fixture.stage === 'final' ? 'bg-white text-[#17182C]' : ''}
                      onClick={() => setEditingFixture(fixture)}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </Button>
                  )}
                  <Button
                    variant={fixture.status === 'live' ? 'lime' : 'primary'}
                    size="sm"
                    onClick={() => onScoreFixture(fixture.id)}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      {fixture.status === 'completed'
                        ? 'Review'
                        : fixture.status === 'live'
                        ? readOnly
                          ? 'Watch Live'
                          : 'Resume'
                        : readOnly
                        ? 'View'
                        : 'Score Live'}
                    </span>
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <EditScoreModal
        open={Boolean(editingFixture)}
        onClose={() => setEditingFixture(null)}
        fixture={editingFixture}
        teamA={editingFixture ? teamMap.get(editingFixture.teamAId) : undefined}
        teamB={editingFixture ? teamMap.get(editingFixture.teamBId) : undefined}
        onSave={onEditFixtureSave}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget && onDeleteFixture) {
            onDeleteFixture(deleteTarget.id);
          }
        }}
        title="Delete This Fixture?"
        description="This removes the match and recalculates the Points Table, Player Stats, and Doubles Pair Leaderboards."
        confirmLabel="Delete Fixture"
      />
    </div>
  );
}
