'use client';

import React from 'react';
import { DoublesPairStats, PlayerStats } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { AiInsightsCard } from '@/components/ai/AiInsightsCard';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { buildPlayerLeaderboardSummary } from '@/lib/ai/build-summary';
import { formatPct } from '@/lib/utils/format';
import { Crown, Flame, Info } from 'lucide-react';

export function TournamentPlayerStatsTab({
  playerStats,
  pairStats = [],
  tournamentName = 'GOC Tournament',
}: {
  playerStats: PlayerStats[];
  pairStats?: DoublesPairStats[];
  tournamentName?: string;
}) {
  const bestSmasher = playerStats.find((p) => p.smashWinners > 0);

  return (
    <div className="space-y-4">
      {bestSmasher && (
        <Card tone="coral" className="p-5 sm:p-6 text-white bg-[#F16C50] border-[#F16C50]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#17182C] text-[#C9F34B] flex items-center justify-center shrink-0">
                <Flame className="w-8 h-8" />
              </div>
              <div className="min-w-0">
                <Badge variant="lime" className="mb-1">
                  BEST SMASHER LEADER
                </Badge>
                <h3 className="font-display text-2xl sm:text-4xl font-extrabold uppercase leading-none break-words">
                  {bestSmasher.playerName}
                </h3>
                <p className="text-xs font-bold text-white/85 mt-1">
                  {bestSmasher.teamName} • {bestSmasher.totalPointsWon} attributed points won
                </p>
              </div>
            </div>
            <div className="rounded-2xl bg-white text-[#17182C] px-5 py-3 text-center">
              <div className="font-display text-4xl font-extrabold leading-none">
                {bestSmasher.smashWinners}
              </div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#F16C50]">
                Smash Winners
              </div>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">
              Player Leaderboards
            </h2>
            <p className="text-xs text-[#17182C]/65">
              Ranked by Smash Winners, then manually attributed points won and sets won.
            </p>
          </div>
        </div>

        <div className="mb-4 rounded-2xl bg-[#F5F2E8] px-4 py-3 flex items-center gap-2.5 text-xs text-[#17182C]/80">
          <Info className="w-4 h-4 text-[#2638C7] shrink-0" />
          <span>
            Individual point attribution (Smash, Drop, Net, Total Points Won) reflects points
            explicitly tagged to a player during live scoring — never inferred automatically.
          </span>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[700px] text-left border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-[#17182C]/10 text-[11px] font-extrabold uppercase tracking-wider text-[#17182C]/60">
                <th className="py-2.5 pr-3">#</th>
                <th className="py-2.5 px-3">Player</th>
                <th className="py-2.5 px-3">Team</th>
                <th className="py-2.5 px-2 text-right">Smashes</th>
                <th className="py-2.5 px-2 text-right">Pts Won</th>
                <th className="py-2.5 px-2 text-right">Drop</th>
                <th className="py-2.5 px-2 text-right">Net</th>
                <th className="py-2.5 px-2 text-right">Matches</th>
                <th className="py-2.5 px-2 text-right">Sets</th>
                <th className="py-2.5 px-2 text-right">W-L</th>
                <th className="py-2.5 pl-2 text-right">Participation</th>
              </tr>
            </thead>
            <tbody>
              {playerStats.map((ps, idx) => (
                <tr key={`${ps.teamId}-${ps.playerId}`} className="border-b border-[#17182C]/5 last:border-0">
                  <td className="py-3 pr-3 font-mono font-bold text-[#17182C]/60">{idx + 1}</td>
                  <td className="py-3 px-3 font-extrabold">
                    <span className="inline-flex items-center gap-1.5">
                      {ps.playerName}
                      {ps.isCaptain && <Crown className="w-3.5 h-3.5 text-[#F16C50]" />}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="inline-flex items-center gap-2">
                      <TeamAvatar
                        team={{
                          name: ps.teamName,
                          color: ps.teamColor,
                          logoPreset: ps.teamLogoPreset,
                          logoDataUrl: ps.teamLogoDataUrl,
                        }}
                        size="xs"
                      />
                      <span className="text-xs font-extrabold text-[#17182C]">{ps.teamName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-right">
                    <span className="inline-block rounded-lg bg-[#F16C50]/15 text-[#F16C50] px-2 py-0.5 font-mono font-extrabold">
                      {ps.smashWinners}
                    </span>
                  </td>
                  <td className="py-3 px-2 text-right font-mono font-bold">{ps.totalPointsWon}</td>
                  <td className="py-3 px-2 text-right font-mono">{ps.dropWinners}</td>
                  <td className="py-3 px-2 text-right font-mono">{ps.netWinners}</td>
                  <td className="py-3 px-2 text-right font-mono">{ps.matchesPlayed}</td>
                  <td className="py-3 px-2 text-right font-mono">{ps.setsPlayed}</td>
                  <td className="py-3 px-2 text-right font-mono">
                    {ps.setsWon}-{ps.setsLost}
                  </td>
                  <td className="py-3 pl-2 text-right font-mono font-bold text-[#2638C7]">
                    {formatPct(ps.participationPercentage)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <AiInsightsCard
        title="Player & Pair AI Insights"
        contextType="player_leaderboard"
        summary={buildPlayerLeaderboardSummary(tournamentName, playerStats, pairStats)}
        contextKey={`players_${tournamentName}_${playerStats.reduce((s, p) => s + p.smashWinners + p.setsPlayed, 0)}`}
      />
    </div>
  );
}
