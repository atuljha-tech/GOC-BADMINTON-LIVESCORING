'use client';

import React from 'react';
import { DoublesPairStats } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { formatPct } from '@/lib/utils/format';
import { Award } from 'lucide-react';

export function TournamentPairStatsTab({ pairStats }: { pairStats: DoublesPairStats[] }) {
  if (pairStats.length === 0) {
    return (
      <EmptyState
        title="No Doubles Pairs Recorded Yet"
        description="Start scoring sets in any fixture to track winning percentages and chemistry for every unique doubles pair."
      />
    );
  }

  const topPair = pairStats[0];

  return (
    <div className="space-y-4">
      {topPair && (
        <Card tone="blue" className="p-5 sm:p-6 court-grid-bg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#C9F34B] text-[#17182C] flex items-center justify-center shrink-0">
                <Award className="w-8 h-8" />
              </div>
              <div className="min-w-0">
                <Badge variant="lime" className="mb-1">
                  #1 BEST DOUBLES PAIR
                </Badge>
                <h3 className="font-display text-2xl sm:text-4xl font-extrabold uppercase text-white leading-none break-words">
                  {topPair.player1Name} & {topPair.player2Name}
                </h3>
                <p className="text-xs font-bold text-white/80 mt-1">
                  {topPair.teamName} • {topPair.setsWon}W–{topPair.setsLost}L across{' '}
                  {topPair.matchesPlayed} {topPair.matchesPlayed === 1 ? 'match' : 'matches'}
                </p>
              </div>
            </div>
            <div className="rounded-2xl bg-[#C9F34B] text-[#17182C] px-5 py-3 text-center">
              <div className="font-display text-4xl font-extrabold leading-none">
                {formatPct(topPair.winningPercentage)}
              </div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider">Win Rate</div>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">
            Best Doubles Pair Leaderboard
          </h2>
          <p className="text-xs text-[#17182C]/65">
            Each unique 2-player combination is tracked independently by both player IDs. Ranked
            by Winning Percentage, then Matches Played and Point Difference.
          </p>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[680px] text-left border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-[#17182C]/10 text-[11px] font-extrabold uppercase tracking-wider text-[#17182C]/60">
                <th className="py-2.5 pr-3">#</th>
                <th className="py-2.5 px-3">Doubles Pair</th>
                <th className="py-2.5 px-3">Team</th>
                <th className="py-2.5 px-2 text-right">Matches</th>
                <th className="py-2.5 px-2 text-right">Sets</th>
                <th className="py-2.5 px-2 text-right">Won</th>
                <th className="py-2.5 px-2 text-right">Lost</th>
                <th className="py-2.5 px-2 text-right">Pts Scored</th>
                <th className="py-2.5 px-2 text-right">Diff</th>
                <th className="py-2.5 pl-2 text-right">Win %</th>
              </tr>
            </thead>
            <tbody>
              {pairStats.map((pair, idx) => (
                <tr key={pair.pairKey} className="border-b border-[#17182C]/5 last:border-0">
                  <td className="py-3 pr-3 font-mono font-bold text-[#17182C]/60">{idx + 1}</td>
                  <td className="py-3 px-3 font-extrabold">
                    {pair.player1Name} &amp; {pair.player2Name}
                  </td>
                  <td className="py-3 px-3">
                    <div className="inline-flex items-center gap-2">
                      <TeamAvatar
                        team={{
                          name: pair.teamName,
                          color: pair.teamColor,
                          logoPreset: pair.teamLogoPreset,
                          logoDataUrl: pair.teamLogoDataUrl,
                        }}
                        size="xs"
                      />
                      <span className="text-xs font-extrabold text-[#17182C]">{pair.teamName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-right font-mono">{pair.matchesPlayed}</td>
                  <td className="py-3 px-2 text-right font-mono">{pair.setsPlayed}</td>
                  <td className="py-3 px-2 text-right font-mono font-bold text-emerald-700">
                    {pair.setsWon}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-[#F16C50]">{pair.setsLost}</td>
                  <td className="py-3 px-2 text-right font-mono font-bold">
                    {pair.pointsScored}
                  </td>
                  <td className="py-3 px-2 text-right font-mono">
                    {pair.pointDifference > 0 ? `+${pair.pointDifference}` : pair.pointDifference}
                  </td>
                  <td className="py-3 pl-2 text-right">
                    <span className="inline-block rounded-lg bg-[#C9F34B] text-[#17182C] px-2.5 py-0.5 font-mono font-extrabold">
                      {formatPct(pair.winningPercentage)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
