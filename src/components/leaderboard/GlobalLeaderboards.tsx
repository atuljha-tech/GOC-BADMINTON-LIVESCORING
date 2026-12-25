'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useGocData } from '@/lib/storage/context';
import { useAuth } from '@/components/auth/AuthGate';
import { calculateTournamentStandings } from '@/lib/tournament/standings';
import { calculateTournamentPlayerStats } from '@/lib/statistics/players';
import { calculateTournamentPairStats } from '@/lib/statistics/pairs';
import { TournamentPointsTableTab } from '@/components/tournaments/TournamentPointsTableTab';
import { TournamentPlayerStatsTab } from '@/components/tournaments/TournamentPlayerStatsTab';
import { TournamentPairStatsTab } from '@/components/tournaments/TournamentPairStatsTab';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn } from '@/lib/utils/cn';
import { Trophy } from 'lucide-react';

export function GlobalLeaderboards() {
  const { isScorer } = useAuth();
  const { isHydrated, tournaments, saveTournament } = useGocData();
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('');
  const [view, setView] = useState<'standings' | 'players' | 'pairs'>('standings');

  const activeTournament = useMemo(() => {
    if (tournaments.length === 0) return null;
    return (
      tournaments.find((t) => t.id === selectedTournamentId) ?? tournaments[0]
    );
  }, [tournaments, selectedTournamentId]);

  const standings = useMemo(
    () => (activeTournament ? calculateTournamentStandings(activeTournament) : []),
    [activeTournament]
  );
  const playerStats = useMemo(
    () => (activeTournament ? calculateTournamentPlayerStats(activeTournament) : []),
    [activeTournament]
  );
  const pairStats = useMemo(
    () => (activeTournament ? calculateTournamentPairStats(activeTournament) : []),
    [activeTournament]
  );

  if (!isHydrated) {
    return <Card className="h-64 animate-pulse bg-white/60" />;
  }

  if (!activeTournament) {
    return (
      <EmptyState
        title="No Tournament Leaderboards Yet"
        description="Create a tournament and complete fixtures to see dynamic points tables, Best Smasher rankings, and Best Doubles Pairs."
        action={
          isScorer ? (
            <Link href="/tournaments?new=1">
              <Button variant="coral">
                <Trophy className="w-4 h-4" />
                <span>Create Tournament</span>
              </Button>
            </Link>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Selector & View Switcher */}
      <Card className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto min-w-0">
          <span className="text-xs font-extrabold uppercase text-[#17182C]/60 shrink-0">
            Tournament:
          </span>
          <select
            value={activeTournament.id}
            onChange={(e) => setSelectedTournamentId(e.target.value)}
            className="w-full sm:w-auto max-w-full min-w-0 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 px-3.5 py-2 text-sm font-extrabold"
          >
            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <Badge variant="lavender">{activeTournament.teams.length} Teams</Badge>
        </div>

        <div className="flex flex-wrap sm:inline-flex rounded-2xl sm:rounded-full bg-[#F5F2E8] p-1 border border-[#17182C]/10 gap-1 w-full sm:w-auto">
          {[
            { id: 'standings' as const, label: 'Points Table' },
            { id: 'players' as const, label: 'Best Smasher & Players' },
            { id: 'pairs' as const, label: 'Best Doubles Pairs' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition-all',
                view === tab.id
                  ? 'bg-[#2638C7] text-white'
                  : 'text-[#17182C]/70 hover:text-[#17182C]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </Card>

      {view === 'standings' && (
        <TournamentPointsTableTab
          tournament={activeTournament}
          standings={standings}
          onUpdateTiebreakOrder={(ids) => {
            void saveTournament({ ...activeTournament, manualTiebreakOrder: ids });
          }}
          readOnly={!isScorer}
        />
      )}
      {view === 'players' && (
        <TournamentPlayerStatsTab
          playerStats={playerStats}
          pairStats={pairStats}
          tournamentName={activeTournament.name}
        />
      )}
      {view === 'pairs' && <TournamentPairStatsTab pairStats={pairStats} />}
    </div>
  );
}
