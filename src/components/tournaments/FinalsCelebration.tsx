'use client';

import React from 'react';
import { DoublesPairStats, PlayerStats, Team, Tournament } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TeamAvatar, TrophySvg } from '@/components/ui/ShuttleIcon';
import { Award, Printer, Sparkles, Trophy } from 'lucide-react';

export function FinalsCelebration({
  tournament,
  champion,
  runnerUp,
  bestSmasher,
  bestPair,
}: {
  tournament: Tournament;
  champion: Team;
  runnerUp: Team;
  bestSmasher?: PlayerStats;
  bestPair?: DoublesPairStats;
}) {
  const finalFixture = tournament.finalFixture;
  const championSide =
    finalFixture?.teamAId === champion.id ? 'A' : 'B';

  const lastSet = finalFixture?.sets[finalFixture.sets.length - 1];
  const winningPairIds: string[] =
    lastSet ? (championSide === 'A' ? lastSet.teamAPairIds : lastSet.teamBPairIds) : [];
  const winningPairNames = champion.players
    .filter((p) => winningPairIds.includes(p.id))
    .map((p) => p.name);

  return (
    <Card className="relative overflow-hidden bg-[#17182C] text-white p-6 sm:p-10 border-4 border-[#C9F34B] shadow-2xl">
      {/* Celebratory Confetti Dots */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[
          { left: '8%', color: '#C9F34B', delay: '0s' },
          { left: '22%', color: '#F16C50', delay: '0.4s' },
          { left: '38%', color: '#2638C7', delay: '0.8s' },
          { left: '54%', color: '#C9F34B', delay: '0.2s' },
          { left: '72%', color: '#F16C50', delay: '0.6s' },
          { left: '88%', color: '#E6E1F6', delay: '1.0s' },
        ].map((dot, idx) => (
          <span
            key={idx}
            className="animate-confetti absolute top-2 w-3 h-3 rounded-sm"
            style={{ left: dot.left, backgroundColor: dot.color, animationDelay: dot.delay }}
          />
        ))}
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          <div className="w-24 h-24 rounded-[28px] bg-[#C9F34B] flex items-center justify-center shadow-xl animate-float-slow shrink-0">
            <TrophySvg className="w-16 h-16" />
          </div>
          <div>
            <Badge variant="lime" className="mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              TOURNAMENT CHAMPIONS CROWNED
            </Badge>
            <h2 className="font-display text-4xl sm:text-6xl font-extrabold uppercase text-[#C9F34B] leading-none">
              {champion.name}
            </h2>
            <p className="mt-2 text-base font-bold text-white/90">
              {tournament.name} Champion • Runners-Up: {runnerUp.name}
            </p>
            {finalFixture && (
              <div className="mt-3 flex flex-wrap justify-center sm:justify-start gap-2">
                <span className="rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold">
                  Final Aggregate: {finalFixture.aggregateScoreA} – {finalFixture.aggregateScoreB}
                </span>
                {finalFixture.sets.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/80"
                  >
                    Set {s.setNumber}: {s.teamAScore}-{s.teamBScore}
                  </span>
                ))}
              </div>
            )}
            {winningPairNames.length > 0 && (
              <p className="mt-2 text-xs font-bold text-[#E6E1F6]">
                Championship Winning Pair: {winningPairNames.join(' & ')}
              </p>
            )}
          </div>
        </div>

        <div className="w-full lg:w-auto flex flex-col gap-3 sm:min-w-[250px]">
          <div className="rounded-2xl bg-white/10 p-4 flex items-center gap-3">
            <TeamAvatar team={champion} size="md" />
            <div>
              <div className="text-[10px] font-extrabold uppercase text-[#C9F34B]">
                1st Place • Champion
              </div>
              <div className="font-display text-xl font-extrabold">{champion.name}</div>
            </div>
          </div>

          {bestSmasher && bestSmasher.smashWinners > 0 && (
            <div className="rounded-2xl bg-white/10 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#F16C50]" />
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-white/60">
                    Best Smasher
                  </div>
                  <div className="text-xs font-extrabold">{bestSmasher.playerName}</div>
                </div>
              </div>
              <Badge variant="coral">{bestSmasher.smashWinners} Smashes</Badge>
            </div>
          )}

          {bestPair && (
            <div className="rounded-2xl bg-white/10 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#C9F34B]" />
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-white/60">
                    Best Doubles Pair
                  </div>
                  <div className="text-xs font-extrabold">
                    {bestPair.player1Name} & {bestPair.player2Name}
                  </div>
                </div>
              </div>
              <Badge variant="lime">{Math.round(bestPair.winningPercentage)}% Win</Badge>
            </div>
          )}

          <Button
            variant="lime"
            size="sm"
            onClick={() => window.print()}
            className="no-print"
          >
            <Printer className="w-4 h-4" />
            <span>Print Championship Summary</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}
