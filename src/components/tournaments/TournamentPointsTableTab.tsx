'use client';

import React from 'react';
import { TeamStanding, Tournament } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { AiInsightsCard } from '@/components/ai/AiInsightsCard';
import { buildTournamentOverviewSummary } from '@/lib/ai/build-summary';
import { formatRatio } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import { ArrowDown, ArrowUp, Info, Trophy } from 'lucide-react';

export function TournamentPointsTableTab({
  tournament,
  standings,
  onUpdateTiebreakOrder,
  readOnly = false,
}: {
  tournament: Tournament;
  standings: TeamStanding[];
  onUpdateTiebreakOrder: (orderedTeamIds: string[]) => void;
  readOnly?: boolean;
}) {
  const hasTiebreakDeadlock = standings.some((s) => s.tiedOnAllStats);

  const moveTeamInTiebreak = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= standings.length) return;
    const ids = standings.map((s) => s.team.id);
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    onUpdateTiebreakOrder(ids);
  };

  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">
              Cumulative Points Table
            </h2>
            <p className="text-xs text-[#17182C]/65">
              Ranked strictly by total cumulative points scored across all completed sets. Top{' '}
              {tournament.config.finalistsCount} teams qualify for the Grand Final.
            </p>
          </div>
          <Badge variant="lime">
            <Trophy className="w-3.5 h-3.5" />
            TOP {tournament.config.finalistsCount} QUALIFY
          </Badge>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[640px] text-left border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-[#17182C]/10 text-[11px] font-extrabold uppercase tracking-wider text-[#17182C]/60">
                <th className="py-3 pr-3">Pos</th>
                <th className="py-3 px-3">Team</th>
                <th className="py-3 px-2 text-center">P</th>
                <th className="py-3 px-2 text-center">W</th>
                <th className="py-3 px-2 text-center">L</th>
                <th className="py-3 px-2 text-center">T</th>
                <th className="py-3 px-3 text-right">Pts Scored</th>
                <th className="py-3 px-3 text-right">Conceded</th>
                <th className="py-3 px-3 text-right">Diff</th>
                <th className="py-3 px-3 text-right">Ratio</th>
                <th className="py-3 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((row, idx) => (
                <tr
                  key={row.team.id}
                  className={cn(
                    'border-b border-[#17182C]/5 last:border-0 transition-colors',
                    row.qualifiedForFinal && 'bg-[#C9F34B]/20'
                  )}
                >
                  <td className="py-3.5 pr-3">
                    <span
                      className={cn(
                        'w-7 h-7 rounded-full font-display text-base font-extrabold inline-flex items-center justify-center',
                        row.qualifiedForFinal
                          ? 'bg-[#17182C] text-[#C9F34B]'
                          : 'bg-[#F5F2E8] text-[#17182C]'
                      )}
                    >
                      {row.position}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <TeamAvatar team={row.team} size="xs" />
                      <span className="font-extrabold">{row.team.name}</span>
                      {!readOnly && row.tiedOnAllStats && (
                        <div className="no-print flex items-center gap-0.5 ml-1">
                          <button
                            type="button"
                            onClick={() => moveTeamInTiebreak(idx, -1)}
                            disabled={idx === 0}
                            title="Organiser tiebreak: move up"
                            className="w-5 h-5 rounded-full bg-white border border-[#17182C]/15 flex items-center justify-center cursor-pointer disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveTeamInTiebreak(idx, 1)}
                            disabled={idx === standings.length - 1}
                            title="Organiser tiebreak: move down"
                            className="w-5 h-5 rounded-full bg-white border border-[#17182C]/15 flex items-center justify-center cursor-pointer disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-2 text-center font-mono font-bold">{row.played}</td>
                  <td className="py-3.5 px-2 text-center font-mono">{row.won}</td>
                  <td className="py-3.5 px-2 text-center font-mono">{row.lost}</td>
                  <td className="py-3.5 px-2 text-center font-mono">{row.tied}</td>
                  <td className="py-3.5 px-3 text-right">
                    <span className="inline-block rounded-lg bg-[#2638C7] text-white px-2.5 py-0.5 font-mono font-extrabold">
                      {row.pointsScored}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono">{row.pointsConceded}</td>
                  <td
                    className={cn(
                      'py-3.5 px-3 text-right font-mono font-bold',
                      row.pointDifference > 0
                        ? 'text-emerald-700'
                        : row.pointDifference < 0
                        ? 'text-[#F16C50]'
                        : ''
                    )}
                  >
                    {row.pointDifference > 0 ? `+${row.pointDifference}` : row.pointDifference}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono font-bold">
                    {formatRatio(row.pointsRatio)}
                  </td>
                  <td className="py-3.5 pl-3 text-right">
                    {row.qualifiedForFinal ? (
                      <Badge variant="lime">QUALIFIED</Badge>
                    ) : (
                      <span className="text-xs font-semibold text-[#17182C]/45">League</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Tiebreaker Legend */}
      <Card tone="lavender" className="p-4 flex items-start gap-3 text-xs">
        <Info className="w-4 h-4 text-[#2638C7] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-extrabold uppercase text-[#17182C]">
            GOC Ranking & Tiebreaker Rules
          </div>
          <p className="text-[#17182C]/80">
            Teams are ranked by <strong>Cumulative Points Scored</strong> (no bonus points for match
            wins). Ties break in order: <strong>1. Higher Point Difference</strong> →{' '}
            <strong>2. Higher Points Ratio</strong> →{' '}
            <strong>3. Head-to-Head Aggregate Points</strong> →{' '}
            <strong>4. Organiser Decision</strong>.
          </p>
          {hasTiebreakDeadlock && (
            <p className="font-bold text-[#F16C50]">
              Statistical deadlock detected: use the up/down arrows next to tied teams to set the
              organiser tiebreak order.
            </p>
          )}
        </div>
      </Card>

      <AiInsightsCard
        title="Points Table & Qualification AI"
        contextType="standings"
        summary={buildTournamentOverviewSummary(tournament, standings, [], [])}
        contextKey={`standings_${tournament.id}_${standings.map((s) => s.pointsScored).join('_')}`}
      />
    </div>
  );
}
