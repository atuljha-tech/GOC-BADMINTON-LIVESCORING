'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useGocData } from '@/lib/storage/context';
import { useAuth } from '@/components/auth/AuthGate';
import { calculateTournamentStandings } from '@/lib/tournament/standings';
import { TournamentWizard } from '@/components/tournaments/TournamentWizard';
import { AiTournamentImporter } from '@/components/tournaments/AiTournamentImporter';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { formatDate } from '@/lib/utils/format';
import { Calendar, Camera, MapPin, Plus, Sparkles, Trash2, Trophy, X } from 'lucide-react';

function TournamentsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isScorer } = useAuth();
  const { isHydrated, tournaments, deleteTournament, loadDemoTournament } = useGocData();

  const [createMode, setCreateMode] = useState<'none' | 'manual' | 'ai'>(() =>
    isScorer && searchParams.get('new') === '1'
      ? 'manual'
      : isScorer && searchParams.get('ai') === '1'
      ? 'ai'
      : 'none'
  );
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleLoadDemo = async () => {
    const demo = await loadDemoTournament();
    router.push(`/tournaments/${demo.id}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="coral" className="mb-2">
            TOURNAMENT ENGINE
          </Badge>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-[#17182C] leading-none">
            Tournaments
          </h1>
          <p className="mt-1.5 text-sm text-[#17182C]/70">
            Organise round-robin leagues, 6-player squads, 3-set matches (customizable anytime), cumulative points tables, and finals.
          </p>
        </div>

        {isScorer && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="outline" onClick={handleLoadDemo}>
              <Sparkles className="w-4 h-4 text-[#2638C7]" />
              <span>Load Demo Cup</span>
            </Button>
            <Button
              variant={createMode === 'ai' ? 'outline' : 'lime'}
              size="lg"
              onClick={() => setCreateMode((m) => (m === 'ai' ? 'none' : 'ai'))}
            >
              {createMode === 'ai' ? <X className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              <span>{createMode === 'ai' ? 'Close AI Import' : 'AI Quick Create (Photo)'}</span>
            </Button>
            <Button
              variant={createMode === 'manual' ? 'outline' : 'coral'}
              size="lg"
              onClick={() => setCreateMode((m) => (m === 'manual' ? 'none' : 'manual'))}
            >
              {createMode === 'manual' ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{createMode === 'manual' ? 'Close Wizard' : 'Create Tournament'}</span>
            </Button>
          </div>
        )}
      </div>

      {isScorer && createMode === 'ai' && (
        <AiTournamentImporter
          onCreated={(created) => {
            setCreateMode('none');
            router.push(`/tournaments/${created.id}?tab=fixtures`);
          }}
          onSwitchToManual={() => setCreateMode('manual')}
          onCancel={() => setCreateMode('none')}
        />
      )}

      {isScorer && createMode === 'manual' && (
        <TournamentWizard
          onCreated={(created) => {
            setCreateMode('none');
            router.push(`/tournaments/${created.id}`);
          }}
          onSwitchToAi={() => setCreateMode('ai')}
          onCancel={() => setCreateMode('none')}
        />
      )}

      {!isHydrated ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="h-44 animate-pulse bg-white/60" />
          <Card className="h-44 animate-pulse bg-white/60" />
        </div>
      ) : tournaments.length === 0 && createMode === 'none' ? (
        <EmptyState
          title="No Tournaments Yet"
          description={
            isScorer
              ? 'Upload a fixtures photo with AI Quick Create, use the 4-step wizard, or load the GOC Demo Cup.'
              : 'No tournaments have been created yet. Check back when a scorer publishes one.'
          }
          action={
            isScorer ? (
              <>
                <Button variant="lime" onClick={() => setCreateMode('ai')}>
                  <Camera className="w-4 h-4" />
                  <span>AI Quick Create (Photo)</span>
                </Button>
                <Button variant="coral" onClick={() => setCreateMode('manual')}>
                  <Trophy className="w-4 h-4" />
                  <span>Create Manually</span>
                </Button>
                <Button variant="outline" onClick={handleLoadDemo}>
                  <Sparkles className="w-4 h-4" />
                  <span>Load Demo Cup</span>
                </Button>
              </>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tournaments.map((t) => {
            const completedCount = t.fixtures.filter((f) => f.status === 'completed').length;
            const standings = calculateTournamentStandings(t);
            const champion = t.teams.find((tm) => tm.id === t.championTeamId);

            return (
              <Card key={t.id} interactive className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={t.status === 'completed' ? 'lime' : 'blue'} className="max-w-full truncate">
                        {t.status === 'completed'
                          ? `CHAMPION: ${champion?.name ?? 'CROWNED'}`
                          : t.status === 'finals_ready' || t.status === 'finals_live'
                          ? 'FINALS STAGE'
                          : 'LEAGUE STAGE'}
                      </Badge>
                      <span className="text-xs font-bold text-[#17182C]/60">
                        {t.format.replace('_', ' ')}
                      </span>
                    </div>
                    {isScorer && (
                      <button
                        type="button"
                        onClick={() => setDeleteId(t.id)}
                        aria-label="Delete tournament"
                        className="w-8 h-8 rounded-full hover:bg-red-50 text-[#17182C]/45 hover:text-red-600 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#17182C]">
                    {t.name}
                  </h2>

                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-bold text-[#17182C]/65">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(t.date)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {t.venue}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#F5F2E8] p-3 text-center">
                    <div>
                      <div className="text-[10px] font-extrabold uppercase text-[#17182C]/55">
                        Teams
                      </div>
                      <div className="font-display text-2xl font-extrabold">{t.teams.length}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-extrabold uppercase text-[#17182C]/55">
                        Fixtures
                      </div>
                      <div className="font-display text-2xl font-extrabold">
                        {completedCount}/{t.fixtures.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-extrabold uppercase text-[#17182C]/55">
                        Leader
                      </div>
                      <div className="text-xs font-extrabold truncate pt-1 text-[#2638C7]">
                        {standings[0]?.team.name ?? '—'}
                      </div>
                    </div>
                  </div>
                </div>

                <Link href={`/tournaments/${t.id}`}>
                  <Button variant="primary" size="md" fullWidth>
                    <span>Open Tournament Dashboard</span>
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
          if (deleteId) void deleteTournament(deleteId);
        }}
        title="Delete Tournament?"
        description="This permanently removes the tournament, all fixtures, sets, and leaderboards."
        confirmLabel="Delete Tournament"
      />
    </div>
  );
}

export default function TournamentsPage() {
  return (
    <Suspense fallback={<Card className="h-64 animate-pulse bg-white/60" />}>
      <TournamentsContent />
    </Suspense>
  );
}
