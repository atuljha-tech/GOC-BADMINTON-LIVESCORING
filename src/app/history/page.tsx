'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useGocData } from '@/lib/storage/context';
import { useAuth } from '@/components/auth/AuthGate';
import { Fixture, Tournament } from '@/types';
import { EditScoreModal } from '@/components/tournaments/EditScoreModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { formatDate, formatDuration } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import { Edit3, ExternalLink, Search } from 'lucide-react';

export default function HistoryPage() {
  const { isScorer } = useAuth();
  const { isHydrated, individualMatches, tournaments, saveTournament } = useGocData();
  const [filter, setFilter] = useState<'all' | 'individual' | 'tournament'>('all');
  const [search, setSearch] = useState('');
  const [editTarget, setEditTarget] = useState<{
    tournament: Tournament;
    fixture: Fixture;
  } | null>(null);

  const tournamentItems = useMemo(() => {
    return tournaments.flatMap((t) => {
      const teamMap = new Map(t.teams.map((tm) => [tm.id, tm]));
      const all = [...t.fixtures, ...(t.finalFixture ? [t.finalFixture] : [])];
      return all
        .filter((f) => f.status === 'completed')
        .map((f) => ({
          kind: 'tournament' as const,
          id: f.id,
          date: t.date,
          completedAt: f.completedAt ?? t.updatedAt,
          title: `${t.name} • ${f.stage === 'final' ? 'Grand Final' : f.roundLabel || `Fixture #${f.order}`}`,
          tournament: t,
          fixture: f,
          teamA: teamMap.get(f.teamAId),
          teamB: teamMap.get(f.teamBId),
        }));
    });
  }, [tournaments]);

  const individualItems = useMemo(
    () =>
      individualMatches
        .filter((m) => m.status === 'completed')
        .map((m) => ({
          kind: 'individual' as const,
          id: m.id,
          date: m.date,
          completedAt: m.completedAt ?? m.updatedAt,
          title: m.name,
          match: m,
        })),
    [individualMatches]
  );

  const combined = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [
      ...(filter !== 'tournament' ? individualItems : []),
      ...(filter !== 'individual' ? tournamentItems : []),
    ].sort((a, b) => b.completedAt.localeCompare(a.completedAt));

    if (!q) return list;
    return list.filter((item) => {
      if (item.kind === 'individual') {
        return (
          item.title.toLowerCase().includes(q) ||
          item.match.teamA.name.toLowerCase().includes(q) ||
          item.match.teamB.name.toLowerCase().includes(q)
        );
      }
      return (
        item.title.toLowerCase().includes(q) ||
        (item.teamA?.name.toLowerCase().includes(q) ?? false) ||
        (item.teamB?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [filter, search, individualItems, tournamentItems]);

  const handleSaveEditedFixture = async (updatedFixture: Fixture) => {
    if (!editTarget) return;
    const t = editTarget.tournament;
    const isFinal = updatedFixture.stage === 'final';
    const nextFixtures = isFinal
      ? t.fixtures
      : t.fixtures.map((f) => (f.id === updatedFixture.id ? updatedFixture : f));
    const nextFinal = isFinal ? updatedFixture : t.finalFixture;

    let championTeamId = t.championTeamId;
    let runnerUpTeamId = t.runnerUpTeamId;
    if (isFinal && updatedFixture.winnerTeamId) {
      championTeamId = updatedFixture.winnerTeamId;
      runnerUpTeamId =
        updatedFixture.winnerTeamId === updatedFixture.teamAId
          ? updatedFixture.teamBId
          : updatedFixture.teamAId;
    }

    await saveTournament({
      ...t,
      fixtures: nextFixtures,
      finalFixture: nextFinal,
      championTeamId,
      runnerUpTeamId,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="navy" className="mb-2">
          COMPLETE ARCHIVE
        </Badge>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-[#17182C] leading-none">
          Match History
        </h1>
        <p className="mt-1.5 text-sm text-[#17182C]/70">
          Review completed individual matches and tournament fixtures. Editing a score recalculates
          standings automatically.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap sm:inline-flex rounded-2xl sm:rounded-full bg-[#F5F2E8] p-1 border border-[#17182C]/10 gap-1 w-full sm:w-auto">
          {[
            { id: 'all' as const, label: 'All Matches' },
            { id: 'individual' as const, label: 'Individual' },
            { id: 'tournament' as const, label: 'Tournament' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition-all',
                filter === tab.id ? 'bg-[#2638C7] text-white' : 'text-[#17182C]/70'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 min-w-0 w-full sm:w-auto sm:min-w-[220px] sm:max-w-sm">
          <Search className="w-4 h-4 text-[#17182C]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team or tournament..."
            className="w-full rounded-full bg-[#F5F2E8] border border-[#17182C]/10 pl-9 pr-4 py-2 text-xs font-bold"
          />
        </div>
      </Card>

      {!isHydrated ? (
        <Card className="h-48 animate-pulse bg-white/60" />
      ) : combined.length === 0 ? (
        <EmptyState
          title="No Completed Matches Yet"
          description="Completed individual matches and tournament fixtures are automatically archived here."
          action={
            isScorer ? (
              <Link href="/matches?new=1">
                <Button variant="primary">Start a Quick Match</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {combined.map((item) => {
            if (item.kind === 'individual') {
              const m = item.match;
              const winner =
                m.winnerSide === 'A' ? m.teamA.name : m.winnerSide === 'B' ? m.teamB.name : 'Draw';
              return (
                <Card key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="blue">INDIVIDUAL</Badge>
                      <span className="text-xs font-bold text-[#17182C]/60">
                        {formatDate(m.date)} • {formatDuration(m.elapsedSeconds)}
                      </span>
                      <Badge variant="lime">{winner} Won</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <TeamAvatar team={m.teamA} size="xs" />
                        <span className="font-extrabold">{m.teamA.name}</span>
                      </div>
                      <span className="rounded-xl bg-[#17182C] text-[#C9F34B] px-3 py-1 font-display text-xl font-extrabold tabular-nums">
                        {m.set.teamAScore} - {m.set.teamBScore}
                      </span>
                      <div className="flex items-center gap-2">
                        <TeamAvatar team={m.teamB} size="xs" />
                        <span className="font-extrabold">{m.teamB.name}</span>
                      </div>
                    </div>
                  </div>
                  <Link href={`/matches/${m.id}`}>
                    <Button variant="outline" size="sm">
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{isScorer ? 'Summary / Edit' : 'View Summary'}</span>
                    </Button>
                  </Link>
                </Card>
              );
            }

            const { tournament, fixture, teamA, teamB } = item;
            if (!teamA || !teamB) return null;
            const winner =
              fixture.winnerSide === 'A'
                ? teamA.name
                : fixture.winnerSide === 'B'
                ? teamB.name
                : 'Tied';

            return (
              <Card key={fixture.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={fixture.stage === 'final' ? 'lime' : 'coral'}>
                      {fixture.stage === 'final' ? 'GRAND FINAL' : 'TOURNAMENT'}
                    </Badge>
                    <span className="text-xs font-bold text-[#17182C]/65">{item.title}</span>
                    <Badge variant="lavender">{winner}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <TeamAvatar team={teamA} size="xs" />
                      <span className="font-extrabold">{teamA.name}</span>
                    </div>
                    <span className="rounded-xl bg-[#17182C] text-[#C9F34B] px-3 py-1 font-display text-xl font-extrabold tabular-nums">
                      {fixture.aggregateScoreA} - {fixture.aggregateScoreB}
                    </span>
                    <div className="flex items-center gap-2">
                      <TeamAvatar team={teamB} size="xs" />
                      <span className="font-extrabold">{teamB.name}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {fixture.sets.map((s) => (
                        <span
                          key={s.id}
                          className="rounded-full bg-[#F5F2E8] px-2.5 py-0.5 text-[11px] font-bold"
                        >
                          S{s.setNumber}: {s.teamAScore}-{s.teamBScore}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isScorer && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditTarget({ tournament, fixture })}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Score</span>
                    </Button>
                  )}
                  <Link href={`/tournaments/${tournament.id}`}>
                    <Button variant="primary" size="sm">
                      <span>Tournament</span>
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <EditScoreModal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        fixture={editTarget?.fixture ?? null}
        teamA={
          editTarget
            ? editTarget.tournament.teams.find((t) => t.id === editTarget.fixture.teamAId)
            : undefined
        }
        teamB={
          editTarget
            ? editTarget.tournament.teams.find((t) => t.id === editTarget.fixture.teamBId)
            : undefined
        }
        onSave={handleSaveEditedFixture}
      />
    </div>
  );
}
