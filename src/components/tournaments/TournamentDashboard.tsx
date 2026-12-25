'use client';

import React, { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fixture, Tournament } from '@/types';
import { useGocData } from '@/lib/storage/context';
import { useAuth } from '@/components/auth/AuthGate';
import { calculateTournamentStandings } from '@/lib/tournament/standings';
import { calculateTournamentPlayerStats } from '@/lib/statistics/players';
import { calculateTournamentPairStats } from '@/lib/statistics/pairs';
import { createFinalFixture } from '@/lib/tournament/fixtures';
import { buildStandingsCsv, buildTournamentExportBundle } from '@/lib/storage/local-storage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { cn } from '@/lib/utils/cn';
import { TournamentOverviewTab } from './TournamentOverviewTab';
import { TournamentFixturesTab } from './TournamentFixturesTab';
import { TournamentLiveScoringTab } from './TournamentLiveScoringTab';
import { TournamentPointsTableTab } from './TournamentPointsTableTab';
import { TournamentPlayerStatsTab } from './TournamentPlayerStatsTab';
import { TournamentPairStatsTab } from './TournamentPairStatsTab';
import { TournamentHistoryTab } from './TournamentHistoryTab';
import { FinalsCelebration } from './FinalsCelebration';
import { EditTournamentModal } from './EditTournamentModal';
import { AddFixtureModal } from './AddFixtureModal';
import {
  Activity,
  Award,
  CalendarDays,
  History,
  LayoutGrid,
  Medal,
  Table2,
  Trophy,
} from 'lucide-react';

type TabId =
  | 'overview'
  | 'fixtures'
  | 'scoring'
  | 'standings'
  | 'players'
  | 'pairs'
  | 'history';

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'fixtures', label: 'Fixtures', icon: CalendarDays },
  { id: 'scoring', label: 'Live Scoring', icon: Activity },
  { id: 'standings', label: 'Points Table', icon: Table2 },
  { id: 'players', label: 'Player Stats', icon: Medal },
  { id: 'pairs', label: 'Pair Stats', icon: Award },
  { id: 'history', label: 'Match History', icon: History },
];

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function TournamentDashboard({ tournament }: { tournament: Tournament }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isScorer } = useAuth();
  const { saveTournament, deleteTournament } = useGocData();

  const [activeTab, setActiveTab] = useState<TabId>(() => {
    const tabParam = searchParams.get('tab') as TabId | null;
    return tabParam && TABS.some((t) => t.id === tabParam) ? tabParam : 'overview';
  });
  const [selectedFixtureId, setSelectedFixtureId] = useState<string | null>(() =>
    searchParams.get('fixture')
  );
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddMatchModal, setShowAddMatchModal] = useState(false);

  const standings = useMemo(() => calculateTournamentStandings(tournament), [tournament]);
  const playerStats = useMemo(() => calculateTournamentPlayerStats(tournament), [tournament]);
  const pairStats = useMemo(() => calculateTournamentPairStats(tournament), [tournament]);

  const handleUpdateFixture = async (updatedFixture: Fixture) => {
    const isFinal = updatedFixture.stage === 'final';
    const nextFixtures = isFinal
      ? tournament.fixtures
      : tournament.fixtures.map((f) => (f.id === updatedFixture.id ? updatedFixture : f));
    const nextFinal = isFinal ? updatedFixture : tournament.finalFixture;

    const allLeagueDone = nextFixtures.every((f) => f.status === 'completed');

    let nextStatus: Tournament['status'] = tournament.status;
    let championTeamId = tournament.championTeamId;
    let runnerUpTeamId = tournament.runnerUpTeamId;

    if (nextFinal) {
      if (nextFinal.status === 'completed' && !nextFinal.isTie && nextFinal.winnerTeamId) {
        nextStatus = 'completed';
        championTeamId = nextFinal.winnerTeamId;
        runnerUpTeamId =
          nextFinal.winnerTeamId === nextFinal.teamAId
            ? nextFinal.teamBId
            : nextFinal.teamAId;
      } else {
        nextStatus = nextFinal.status === 'live' ? 'finals_live' : 'finals_ready';
      }
    } else if (allLeagueDone) {
      nextStatus = 'finals_ready';
    } else {
      nextStatus = 'league';
    }

    await saveTournament({
      ...tournament,
      fixtures: nextFixtures,
      finalFixture: nextFinal,
      status: nextStatus,
      championTeamId,
      runnerUpTeamId,
    });
  };

  const handleCreateFinal = async () => {
    if (standings.length < 2) return;
    const finalist1 = standings[0].team;
    const finalist2 = standings[1].team;
    const finalFix = createFinalFixture(finalist1, finalist2, tournament.config);
    await saveTournament({
      ...tournament,
      finalFixture: finalFix,
      status: 'finals_ready',
    });
    setSelectedFixtureId(finalFix.id);
    setActiveTab('scoring');
  };

  const handleAddFixture = async (newFixture: Fixture, openLiveScoring: boolean) => {
    const nextFixtures = [...tournament.fixtures, newFixture].map((f, idx) => ({
      ...f,
      order: idx + 1,
    }));
    const allLeagueDone = nextFixtures.every((f) => f.status === 'completed');

    let nextStatus: Tournament['status'] = tournament.status;
    if (tournament.status !== 'completed') {
      if (tournament.finalFixture) {
        nextStatus = tournament.finalFixture.status === 'live' ? 'finals_live' : 'finals_ready';
      } else {
        nextStatus = allLeagueDone ? 'finals_ready' : 'league';
      }
    }

    await saveTournament({
      ...tournament,
      fixtures: nextFixtures,
      status: nextStatus,
    });

    if (openLiveScoring) {
      setSelectedFixtureId(newFixture.id);
      setActiveTab('scoring');
    }
  };

  const handleDeleteFixture = async (fixtureId: string) => {
    const isFinal = tournament.finalFixture?.id === fixtureId;
    const nextFixtures = isFinal
      ? tournament.fixtures
      : tournament.fixtures
          .filter((f) => f.id !== fixtureId)
          .map((f, idx) => ({ ...f, order: idx + 1 }));
    const nextFinal = isFinal ? null : tournament.finalFixture;
    const allLeagueDone =
      nextFixtures.length > 0 && nextFixtures.every((f) => f.status === 'completed');

    let nextStatus: Tournament['status'] = tournament.status;
    let championTeamId = tournament.championTeamId;
    let runnerUpTeamId = tournament.runnerUpTeamId;
    if (isFinal) {
      nextStatus = allLeagueDone ? 'finals_ready' : 'league';
      championTeamId = null;
      runnerUpTeamId = null;
    } else if (tournament.status !== 'completed' && !nextFinal) {
      nextStatus = allLeagueDone ? 'finals_ready' : 'league';
    }

    await saveTournament({
      ...tournament,
      fixtures: nextFixtures,
      finalFixture: nextFinal,
      status: nextStatus,
      championTeamId,
      runnerUpTeamId,
    });

    if (selectedFixtureId === fixtureId) {
      setSelectedFixtureId(nextFixtures[0]?.id ?? null);
    }
  };

  const handleUpdateTiebreakOrder = async (orderedTeamIds: string[]) => {
    await saveTournament({
      ...tournament,
      manualTiebreakOrder: orderedTeamIds,
    });
  };

  const handleExportJson = () => {
    const bundle = buildTournamentExportBundle(tournament);
    triggerDownload(
      `${tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
  };

  const handleExportCsv = () => {
    const csv = buildStandingsCsv(tournament.name, standings);
    triggerDownload(
      `${tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-standings.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
  };

  const handleDeleteTournament = async () => {
    await deleteTournament(tournament.id);
    router.push('/tournaments');
  };

  const championTeam = tournament.teams.find((t) => t.id === tournament.championTeamId);
  const runnerUpTeam = tournament.teams.find((t) => t.id === tournament.runnerUpTeamId);

  return (
    <div className="space-y-5">
      {/* Champion Trophy Screen when Tournament Completed */}
      {tournament.status === 'completed' && championTeam && runnerUpTeam && (
        <FinalsCelebration
          tournament={tournament}
          champion={championTeam}
          runnerUp={runnerUpTeam}
          bestSmasher={playerStats.find((p) => p.smashWinners > 0)}
          bestPair={pairStats[0]}
        />
      )}

      {/* Final Fixture Ready Callout */}
      {tournament.finalFixture && tournament.status !== 'completed' && (
        <Card tone="navy" className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#C9F34B] text-[#17182C] flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <Badge variant="lime">GRAND FINAL READY</Badge>
              <div className="font-display text-xl sm:text-2xl font-extrabold uppercase text-white mt-0.5 break-words">
                {tournament.teams.find((t) => t.id === tournament.finalFixture?.teamAId)?.name} vs{' '}
                {tournament.teams.find((t) => t.id === tournament.finalFixture?.teamBId)?.name}
              </div>
            </div>
          </div>
          <Button
            variant="lime"
            size="sm"
            onClick={() => {
              setSelectedFixtureId(tournament.finalFixture!.id);
              setActiveTab('scoring');
            }}
          >
            <span>{isScorer ? 'Score Grand Final' : 'View Grand Final'}</span>
          </Button>
        </Card>
      )}

      {/* 7-Tab Navigation Pills */}
      <div className="no-print overflow-x-auto pb-1">
        <div className="inline-flex min-w-full sm:min-w-0 items-center gap-1.5 rounded-full bg-white p-1.5 border border-[#17182C]/10 shadow-sm">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-2 text-xs font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer',
                  active
                    ? 'bg-[#2638C7] text-white shadow-xs'
                    : 'text-[#17182C]/70 hover:text-[#17182C] hover:bg-[#F5F2E8]'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'overview' && (
        <TournamentOverviewTab
          tournament={tournament}
          standings={standings}
          playerStats={playerStats}
          pairStats={pairStats}
          onStartFixture={(fixId) => {
            setSelectedFixtureId(fixId);
            setActiveTab('scoring');
          }}
          onCreateFinal={handleCreateFinal}
          onExportJson={handleExportJson}
          onExportCsv={handleExportCsv}
          onEditRequest={() => setShowEditModal(true)}
          onAddMatchRequest={() => setShowAddMatchModal(true)}
          onDeleteRequest={() => setShowDeleteConfirm(true)}
          readOnly={!isScorer}
        />
      )}

      {activeTab === 'fixtures' && (
        <TournamentFixturesTab
          tournament={tournament}
          onScoreFixture={(fixId) => {
            setSelectedFixtureId(fixId);
            setActiveTab('scoring');
          }}
          onEditFixtureSave={handleUpdateFixture}
          onAddMatchRequest={() => setShowAddMatchModal(true)}
          onDeleteFixture={handleDeleteFixture}
          readOnly={!isScorer}
        />
      )}

      {activeTab === 'scoring' && (
        <TournamentLiveScoringTab
          tournament={tournament}
          selectedFixtureId={selectedFixtureId}
          onSelectFixture={setSelectedFixtureId}
          onUpdateFixture={handleUpdateFixture}
          onGoToStandings={() => setActiveTab('standings')}
          onEditTournament={isScorer ? () => setShowEditModal(true) : undefined}
          onAddMatchRequest={isScorer ? () => setShowAddMatchModal(true) : undefined}
          readOnly={!isScorer}
        />
      )}

      {activeTab === 'standings' && (
        <TournamentPointsTableTab
          tournament={tournament}
          standings={standings}
          onUpdateTiebreakOrder={handleUpdateTiebreakOrder}
          readOnly={!isScorer}
        />
      )}

      {activeTab === 'players' && (
        <TournamentPlayerStatsTab
          playerStats={playerStats}
          pairStats={pairStats}
          tournamentName={tournament.name}
        />
      )}

      {activeTab === 'pairs' && <TournamentPairStatsTab pairStats={pairStats} />}

      {activeTab === 'history' && (
        <TournamentHistoryTab
          tournament={tournament}
          onEditFixtureSave={handleUpdateFixture}
          readOnly={!isScorer}
        />
      )}

      {isScorer && (
        <>
          <EditTournamentModal
            open={showEditModal}
            onClose={() => setShowEditModal(false)}
            tournament={tournament}
            onSave={async (updated) => {
              await saveTournament(updated);
            }}
          />

          <AddFixtureModal
            open={showAddMatchModal}
            onClose={() => setShowAddMatchModal(false)}
            tournament={tournament}
            onAdd={handleAddFixture}
          />

          <ConfirmDialog
            open={showDeleteConfirm}
            onClose={() => setShowDeleteConfirm(false)}
            onConfirm={handleDeleteTournament}
            title="Delete Tournament?"
            description={`Are you sure you want to permanently delete "${tournament.name}"? All fixtures, sets, and statistics will be removed.`}
            confirmLabel="Delete Tournament"
          />
        </>
      )}
    </div>
  );
}
