'use client';

import React from 'react';
import {
  DoublesPairStats,
  PlayerStats,
  TeamStanding,
  Tournament,
} from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { AiInsightsCard } from '@/components/ai/AiInsightsCard';
import { buildTournamentOverviewSummary } from '@/lib/ai/build-summary';
import { formatDate } from '@/lib/utils/format';
import {
  Award,
  Calendar,
  CheckCircle2,
  Download,
  Flame,
  MapPin,
  Play,
  Plus,
  Printer,
  Settings2,
  Trash2,
  Trophy,
} from 'lucide-react';

export function TournamentOverviewTab({
  tournament,
  standings,
  playerStats,
  pairStats,
  onStartFixture,
  onCreateFinal,
  onExportJson,
  onExportCsv,
  onEditRequest,
  onAddMatchRequest,
  onDeleteRequest,
  readOnly = false,
}: {
  tournament: Tournament;
  standings: TeamStanding[];
  playerStats: PlayerStats[];
  pairStats: DoublesPairStats[];
  onStartFixture: (fixtureId: string) => void;
  onCreateFinal: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onEditRequest: () => void;
  onAddMatchRequest?: () => void;
  onDeleteRequest: () => void;
  readOnly?: boolean;
}) {
  const totalFixtures = tournament.fixtures.length;
  const completedFixtures = tournament.fixtures.filter((f) => f.status === 'completed').length;
  const liveFixtures = tournament.fixtures.filter((f) => f.status === 'live').length;
  const remainingFixtures = totalFixtures - completedFixtures;
  const totalPointsScored =
    tournament.fixtures.reduce((sum, f) => sum + f.aggregateScoreA + f.aggregateScoreB, 0) +
    (tournament.finalFixture
      ? tournament.finalFixture.aggregateScoreA + tournament.finalFixture.aggregateScoreB
      : 0);

  const topTwo = standings.slice(0, 2);
  const allLeagueDone = totalFixtures > 0 && completedFixtures === totalFixtures;
  const nextUpcoming = tournament.fixtures.find((f) => f.status !== 'completed');
  const bestSmasher = playerStats.find((p) => p.smashWinners > 0);
  const bestPair = pairStats[0];

  return (
    <div className="space-y-5">
      {/* Tournament Summary Header Card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{tournament.format.replace('_', ' ').toUpperCase()}</Badge>
              <Badge variant="lime">
                {tournament.config.setsPerFixture} Sets × {tournament.config.pointsPerSet} Pts
              </Badge>
              <Badge variant="lavender">Cumulative Points Ranking</Badge>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase">
              {tournament.name}
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[#17182C]/70">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#2638C7]" />
                {formatDate(tournament.date)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#F16C50]" />
                {tournament.venue}
              </span>
            </div>
            {tournament.description && (
              <p className="text-sm text-[#17182C]/75 max-w-3xl">{tournament.description}</p>
            )}
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {!readOnly && onAddMatchRequest && (
              <Button variant="primary" size="sm" onClick={onAddMatchRequest}>
                <Plus className="w-4 h-4" />
                <span>Add Match</span>
              </Button>
            )}
            {!readOnly && (
              <Button variant="lime" size="sm" onClick={onEditRequest}>
                <Settings2 className="w-4 h-4" />
                <span>Edit Squads &amp; Sets</span>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onExportJson}>
              <Download className="w-4 h-4" />
              <span>Export JSON</span>
            </Button>
            <Button variant="outline" size="sm" onClick={onExportCsv}>
              <Download className="w-4 h-4" />
              <span>Standings CSV</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </Button>
            {!readOnly && (
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-50"
                onClick={onDeleteRequest}
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card tone="lavender" className="p-4">
          <div className="text-[11px] font-extrabold uppercase text-[#17182C]/65">Teams</div>
          <div className="font-display text-3xl font-extrabold text-[#2638C7] tabular-nums">
            {tournament.teams.length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-extrabold uppercase text-[#17182C]/60">Total Fixtures</div>
          <div className="font-display text-3xl font-extrabold tabular-nums">{totalFixtures}</div>
        </Card>
        <Card tone="lime" className="p-4">
          <div className="text-[11px] font-extrabold uppercase text-[#17182C]/70">Completed</div>
          <div className="font-display text-3xl font-extrabold tabular-nums">
            {completedFixtures}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-extrabold uppercase text-[#17182C]/60">Remaining</div>
          <div className="font-display text-3xl font-extrabold text-[#F16C50] tabular-nums">
            {remainingFixtures}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-extrabold uppercase text-[#17182C]/60">Live Now</div>
          <div className="font-display text-3xl font-extrabold text-[#2638C7] tabular-nums">
            {liveFixtures}
          </div>
        </Card>
        <Card tone="navy" className="p-4">
          <div className="text-[11px] font-extrabold uppercase text-white/65">Points Scored</div>
          <div className="font-display text-3xl font-extrabold text-[#C9F34B] tabular-nums">
            {totalPointsScored}
          </div>
        </Card>
      </div>

      {/* Finals Qualification Callout */}
      {allLeagueDone && !tournament.finalFixture && topTwo.length === 2 && (
        <Card tone="blue" className="p-6 court-grid-bg">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <Badge variant="lime" className="mb-2">
                <CheckCircle2 className="w-3.5 h-3.5" />
                ALL LEAGUE FIXTURES COMPLETED
              </Badge>
              <h3 className="font-display text-3xl font-extrabold uppercase text-white">
                Finalists Qualified: {topTwo[0].team.name} vs {topTwo[1].team.name}
              </h3>
              <p className="text-sm text-white/80 mt-1">
                Top 2 teams qualified by cumulative tournament points ({topTwo[0].pointsScored} pts
                and {topTwo[1].pointsScored} pts). Launch the Grand Final to crown the champion!
              </p>
            </div>
            {!readOnly && (
              <Button variant="lime" size="lg" onClick={onCreateFinal}>
                <Trophy className="w-5 h-5" />
                <span>Generate &amp; Score Final</span>
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Top 2 & Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl font-extrabold uppercase">
              Current Top Two Teams
            </h3>
            <Badge variant="lime">Finalists Zone</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {topTwo.map((row) => (
              <div
                key={row.team.id}
                className="rounded-2xl bg-[#F5F2E8] p-4 border-2 border-[#17182C]/10 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[#17182C] text-[#C9F34B] font-display text-lg font-extrabold flex items-center justify-center shrink-0">
                    #{row.position}
                  </span>
                  <TeamAvatar team={row.team} size="sm" />
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm truncate">{row.team.name}</div>
                    <div className="text-[11px] font-bold text-[#17182C]/60">
                      {row.played} played • Diff {row.pointDifference >= 0 ? '+' : ''}
                      {row.pointDifference}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-display text-3xl font-extrabold text-[#2638C7] leading-none">
                    {row.pointsScored}
                  </div>
                  <div className="text-[10px] font-extrabold uppercase text-[#17182C]/50">PTS</div>
                </div>
              </div>
            ))}
          </div>

          {nextUpcoming && (
            <div className="pt-3 border-t border-[#17182C]/10 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-[#17182C]/75">
                Next Up:{' '}
                <span className="text-[#17182C]">
                  {tournament.teams.find((t) => t.id === nextUpcoming.teamAId)?.name} vs{' '}
                  {tournament.teams.find((t) => t.id === nextUpcoming.teamBId)?.name}
                </span>
              </div>
              <Button variant="primary" size="sm" onClick={() => onStartFixture(nextUpcoming.id)}>
                <Play className="w-3.5 h-3.5" />
                <span>{readOnly ? 'View Next Fixture' : 'Start Next Fixture'}</span>
              </Button>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-2xl font-extrabold uppercase">Leaders Snapshot</h3>

          <div className="rounded-2xl bg-[#F5F2E8] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#F16C50]/15 text-[#F16C50] flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold uppercase text-[#17182C]/60">
                  Best Smasher
                </div>
                <div className="font-extrabold text-sm truncate">
                  {bestSmasher ? bestSmasher.playerName : 'No smashes tagged yet'}
                </div>
              </div>
            </div>
            {bestSmasher && <Badge variant="coral">{bestSmasher.smashWinners} Smashes</Badge>}
          </div>

          <div className="rounded-2xl bg-[#F5F2E8] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#2638C7]/15 text-[#2638C7] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold uppercase text-[#17182C]/60">
                  Best Doubles Pair
                </div>
                <div className="font-extrabold text-sm truncate">
                  {bestPair
                    ? `${bestPair.player1Name} & ${bestPair.player2Name}`
                    : 'No pairs completed yet'}
                </div>
              </div>
            </div>
            {bestPair && <Badge variant="lime">{Math.round(bestPair.winningPercentage)}% Win</Badge>}
          </div>
        </Card>
      </div>

      <AiInsightsCard
        title="Tournament AI Insights"
        contextType="tournament_overview"
        summary={buildTournamentOverviewSummary(tournament, standings, playerStats, pairStats)}
        contextKey={`trn_overview_${tournament.id}_${completedFixtures}`}
      />
    </div>
  );
}
