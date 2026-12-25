'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils/cn';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Scale,
  Swords,
  Trophy,
  User,
  Users,
} from 'lucide-react';

type RuleFilter = 'all' | 'singles' | 'doubles' | 'goc';

function CourtDiagram({ mode }: { mode: 'singles' | 'doubles' }) {
  return (
    <svg
      viewBox="0 0 360 190"
      className="w-full h-auto rounded-2xl border-2 border-[#17182C]/15 bg-[#1B6B46]"
      role="img"
      aria-label={mode === 'singles' ? 'Badminton Singles Court Lines' : 'Badminton Doubles Court Lines'}
    >
      {/* Outer court boundary */}
      <rect x="20" y="15" width="320" height="160" fill="#1E7B50" stroke="#FFFFFF" strokeWidth="2.5" />

      {/* Highlighted active playing area */}
      {mode === 'singles' ? (
        <rect x="20" y="30" width="320" height="130" fill="#C9F34B" fillOpacity="0.22" />
      ) : (
        <rect x="20" y="15" width="320" height="160" fill="#C9F34B" fillOpacity="0.18" />
      )}

      {/* Doubles long service line (inside back boundary) */}
      <line x1="42" y1="15" x2="42" y2="175" stroke="#FFFFFF" strokeWidth="1.8" strokeDasharray={mode === 'doubles' ? '4 2' : undefined} />
      <line x1="318" y1="15" x2="318" y2="175" stroke="#FFFFFF" strokeWidth="1.8" strokeDasharray={mode === 'doubles' ? '4 2' : undefined} />

      {/* Singles sidelines */}
      <line x1="20" y1="30" x2="340" y2="30" stroke="#FFFFFF" strokeWidth="2" />
      <line x1="20" y1="160" x2="340" y2="160" stroke="#FFFFFF" strokeWidth="2" />

      {/* Short service lines */}
      <line x1="142" y1="15" x2="142" y2="175" stroke="#FFFFFF" strokeWidth="2" />
      <line x1="218" y1="15" x2="218" y2="175" stroke="#FFFFFF" strokeWidth="2" />

      {/* Center lines (from short service line to back) */}
      <line x1="20" y1="95" x2="142" y2="95" stroke="#FFFFFF" strokeWidth="2" />
      <line x1="218" y1="95" x2="340" y2="95" stroke="#FFFFFF" strokeWidth="2" />

      {/* Net */}
      <line x1="180" y1="10" x2="180" y2="180" stroke="#C9F34B" strokeWidth="4" />

      {/* Labels */}
      <text x="180" y="187" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
        NET
      </text>
      {mode === 'singles' ? (
        <text x="90" y="65" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
          NARROW SIDES • LONG BACK
        </text>
      ) : (
        <text x="90" y="65" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
          WIDE SIDES • SHORT SERVE LINE
        </text>
      )}
    </svg>
  );
}

export default function BadmintonRulesPage() {
  const [filter, setFilter] = useState<RuleFilter>('all');

  const showSingles = filter === 'all' || filter === 'singles';
  const showDoubles = filter === 'all' || filter === 'doubles';
  const showGoc = filter === 'all' || filter === 'goc';

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="rounded-[32px] bg-[#2638C7] text-white court-grid-bg p-6 sm:p-10 shadow-xl shadow-[#2638C7]/20">
        <div className="max-w-3xl space-y-3">
          <Badge variant="lime">
            <BookOpen className="w-3.5 h-3.5" />
            OFFICIAL RULEBOOK
          </Badge>
          <h1 className="font-display text-4xl sm:text-6xl font-extrabold uppercase leading-[0.95]">
            Badminton Official Rules
          </h1>
          <p className="text-sm sm:text-base text-white/85 leading-relaxed">
            A clear, easy-to-follow guide to official Singles and Doubles badminton rules—plus how
            our GOC Tournament League format works on court.
          </p>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2 pt-2">
            {[
              { id: 'all' as const, label: 'All Rules' },
              { id: 'singles' as const, label: 'Singles Rules' },
              { id: 'doubles' as const, label: 'Doubles Rules' },
              { id: 'goc' as const, label: 'GOC League Rules' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'rounded-full px-4 py-2 text-xs font-extrabold transition-all cursor-pointer',
                  filter === tab.id
                    ? 'bg-[#C9F34B] text-[#17182C]'
                    : 'bg-white/15 text-white hover:bg-white/25'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Universal Basics (Always helpful at top when viewing All/Singles/Doubles) */}
      {filter !== 'goc' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 space-y-2">
            <Badge variant="blue">1. RALLY SCORING</Badge>
            <h2 className="font-display text-2xl font-extrabold uppercase">Every Rally Scores</h2>
            <p className="text-xs sm:text-sm text-[#17182C]/75 leading-relaxed">
              Every rally awards <strong>1 point</strong> to whichever side wins it—regardless of
              who served. The rally winner also gets the next serve.
            </p>
          </Card>

          <Card className="p-5 space-y-2">
            <Badge variant="coral">2. OFFICIAL BWF MATCH</Badge>
            <h2 className="font-display text-2xl font-extrabold uppercase">Best of 3 × 21</h2>
            <p className="text-xs sm:text-sm text-[#17182C]/75 leading-relaxed">
              Standard BWF matches are best of 3 games to <strong>21 points</strong>. At 20–20, a
              2-point lead wins; at 29–29, the player/pair reaching <strong>30</strong> wins.
            </p>
          </Card>

          <Card className="p-5 space-y-2">
            <Badge variant="lime">3. SERVE &amp; LINES</Badge>
            <h2 className="font-display text-2xl font-extrabold uppercase">Lines Are In</h2>
            <p className="text-xs sm:text-sm text-[#17182C]/75 leading-relaxed">
              If the shuttle lands <strong>on any boundary line</strong>, it is IN. Serves must be
              hit diagonally underhand (below 1.15m / waist height) with both feet touching the
              floor.
            </p>
          </Card>
        </section>
      )}

      {/* SINGLES RULES */}
      {showSingles && (
        <Card className="p-5 sm:p-7 space-y-5 border-2 border-[#2638C7]/15">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#E6E1F6] text-[#2638C7] flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <div>
                <Badge variant="blue" className="mb-1">
                  1 VS 1 FORMAT
                </Badge>
                <h2 className="font-display text-3xl font-extrabold uppercase leading-none">
                  Singles Rules
                </h2>
              </div>
            </div>
            <span className="text-xs font-extrabold text-[#2638C7]">
              Long &amp; Narrow Court
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3 text-sm text-[#17182C]/85">
              <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-1.5">
                <h3 className="font-extrabold text-[#17182C]">Court Boundaries (Long &amp; Narrow)</h3>
                <p className="text-xs sm:text-sm leading-relaxed">
                  Singles uses the <strong>inner sidelines</strong> (narrower width) and the{' '}
                  <strong>outermost back boundary line</strong> for both serving and rallying. The
                  outer side alleys are always OUT in singles.
                </p>
              </div>

              <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-1.5">
                <h3 className="font-extrabold text-[#17182C]">Which Side Do You Serve From?</h3>
                <ul className="space-y-1 text-xs sm:text-sm">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2638C7] shrink-0 mt-0.5" />
                    <span>
                      <strong>Even score (0, 2, 4, 6...):</strong> Server stands in the{' '}
                      <strong>RIGHT</strong> service court and serves diagonally to opponent&apos;s
                      right box.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2638C7] shrink-0 mt-0.5" />
                    <span>
                      <strong>Odd score (1, 3, 5, 7...):</strong> Server stands in the{' '}
                      <strong>LEFT</strong> service court and serves diagonally to opponent&apos;s
                      left box.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-1.5">
                <h3 className="font-extrabold text-[#17182C]">Rotation &amp; Changing Ends</h3>
                <p className="text-xs sm:text-sm leading-relaxed">
                  Whoever wins the rally gets 1 point and becomes the server. Players change ends
                  after Game 1, after Game 2 (if going to Game 3), and in Game 3 when the leading
                  score hits <strong>11 points</strong> (or halfway in shorter sets).
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <CourtDiagram mode="singles" />
              <p className="text-[11px] font-bold text-center text-[#17182C]/60">
                Highlighted area shows valid Singles play &amp; serve zone
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* DOUBLES RULES */}
      {showDoubles && (
        <Card className="p-5 sm:p-7 space-y-5 border-2 border-[#F16C50]/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#F16C50]/15 text-[#F16C50] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <Badge variant="coral" className="mb-1">
                  2 VS 2 FORMAT
                </Badge>
                <h2 className="font-display text-3xl font-extrabold uppercase leading-none">
                  Doubles Rules
                </h2>
              </div>
            </div>
            <span className="text-xs font-extrabold text-[#F16C50]">
              Wide Court • Short Serve Back Line
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3 text-sm text-[#17182C]/85">
              <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-1.5">
                <h3 className="font-extrabold text-[#17182C]">
                  Court Boundaries (Wide &amp; Short on Serve)
                </h3>
                <ul className="space-y-1 text-xs sm:text-sm">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0 mt-0.5" />
                    <span>
                      <strong>On the Serve:</strong> Wide outer sidelines are IN, but the back
                      boundary is the <strong>inner (short) doubles service line</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0 mt-0.5" />
                    <span>
                      <strong>During the Rally:</strong> The <strong>entire outer court</strong>{' '}
                      (wide sidelines + outermost back line) is IN!
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-1.5">
                <h3 className="font-extrabold text-[#17182C]">
                  Serving Order &amp; Switching Positions (Most Important!)
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0 mt-0.5" />
                    <span>
                      <strong>Only 1 server per side:</strong> There is no &ldquo;second
                      serve&rdquo; in modern doubles. When the serving side loses a rally, serve
                      immediately passes to the opponents.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0 mt-0.5" />
                    <span>
                      <strong>Only the serving pair switches sides:</strong> If you serve and win
                      the point, you and your partner swap left/right boxes and the same player
                      serves again.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#F16C50] shrink-0 mt-0.5" />
                    <span>
                      <strong>Receiving pair never swaps:</strong> When the receiving side wins a
                      rally, they gain 1 point and stay in their current boxes—whoever stands in the
                      box matching their new score (Right = Even, Left = Odd) serves next!
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-1.5">
                <h3 className="font-extrabold text-[#17182C]">Who Can Return the Serve?</h3>
                <p className="text-xs sm:text-sm leading-relaxed">
                  Only the diagonally opposite receiver may return the serve. If the partner hits
                  the serve—or the shuttle touches the partner—the serving team wins the point.
                  After the serve is returned, any player on either side can hit any shot anywhere
                  on their side.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <CourtDiagram mode="doubles" />
              <p className="text-[11px] font-bold text-center text-[#17182C]/60">
                Doubles uses full width; dashed inner back line applies on serve only
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* COMMON FAULTS & LETS */}
      {filter !== 'goc' && (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#F16C50]" />
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">
              Common Faults &amp; Lets
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="rounded-2xl bg-[#F5F2E8] p-4 space-y-2">
              <div className="font-extrabold uppercase text-[#F16C50]">It&apos;s a Fault (Point Lost) If:</div>
              <ul className="space-y-1 text-[#17182C]/80 list-disc pl-4">
                <li>Shuttle lands outside the court lines, passes under/through the net, or hits the ceiling.</li>
                <li>Server strikes the shuttle above waist/1.15m height or lifts a foot before contact.</li>
                <li>A player touches the net with their racket, clothes, or body while shuttle is in play.</li>
                <li>Shuttle is hit twice in succession by the same side, or caught/slung on the racket.</li>
                <li>A player reaches over the net to strike the shuttle before it crosses to their side.</li>
              </ul>
            </div>

            <div className="rounded-2xl bg-[#E6E1F6] p-4 space-y-2">
              <div className="font-extrabold uppercase text-[#2638C7]">It&apos;s a Let (Replay Point) If:</div>
              <ul className="space-y-1 text-[#17182C]/80 list-disc pl-4">
                <li>Server serves before the receiver is ready.</li>
                <li>Shuttle gets caught in the net and remains suspended on top after passing over (on rally; fault if on serve!).</li>
                <li>A shuttle from an adjacent court rolls/flies into play and distracts players.</li>
                <li>Shuttle disintegrates completely during play (base separates from feathers).</li>
              </ul>
            </div>
          </div>
        </Card>
      )}

      {/* GOC TOURNAMENT OFFICIAL LEAGUE RULES */}
      {showGoc && (
        <Card className="p-6 sm:p-8 space-y-5 bg-[#17182C] text-white border-2 border-[#C9F34B]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Badge variant="lime" className="mb-2">
                <Trophy className="w-3.5 h-3.5" />
                GOC TOURNAMENT FORMAT
              </Badge>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white leading-none">
                GOC Official League Rules
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-white/75">
                Designed so every squad player gets court time and every single point counts toward
                the championship.
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#C9F34B]/15 flex items-center justify-center shrink-0">
              <Scale className="w-7 h-7 text-[#C9F34B]" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="rounded-2xl bg-white/10 border border-white/10 p-4 sm:p-5 space-y-2">
              <div className="font-display text-xl font-extrabold text-[#C9F34B] uppercase">
                1. Three 15-Point Doubles Sets
              </div>
              <p className="text-white/90 leading-relaxed">
                Every Round Robin league fixture defaults to <strong>3 doubles sets</strong> played
                to <strong>15 points each</strong> (fully configurable by the organiser). The combined
                aggregate score across all sets determines the fixture winner.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/10 p-4 sm:p-5 space-y-2">
              <div className="font-display text-xl font-extrabold text-[#C9F34B] uppercase">
                2. Mandatory Squad Participation
              </div>
              <p className="text-white/90 leading-relaxed">
                With <strong>6 players per team</strong> (customizable anytime), every squad member
                plays in at least one set of every league fixture unless the organiser explicitly
                approves an override.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/10 p-4 sm:p-5 space-y-2">
              <div className="font-display text-xl font-extrabold text-[#C9F34B] uppercase">
                3. Cumulative Points Table (No Bonus Points)
              </div>
              <p className="text-white/90 leading-relaxed">
                Teams do <strong>not</strong> receive 2-point match-win bonuses. Every single rally
                point scored across all sets is added directly to the team&apos;s tournament
                total (e.g., 15 + 12 + 15 = <strong>42 points</strong>).
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/10 p-4 sm:p-5 space-y-2">
              <div className="font-display text-xl font-extrabold text-[#C9F34B] uppercase">
                4. Top 2 Finals &amp; Tiebreakers
              </div>
              <p className="text-white/90 leading-relaxed">
                The <strong>Top 2 teams</strong> on cumulative points qualify for the Grand Final.
                Ties break in order: <strong>1) Point Difference</strong> →{' '}
                <strong>2) Points Ratio</strong> → <strong>3) Head-to-Head Points</strong> →{' '}
                <strong>4) Organiser Decision</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/matches?new=1">
              <Button variant="lime" size="md">
                <Swords className="w-4 h-4" />
                <span>Start Quick Match</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href="/tournaments?new=1">
              <Button variant="coral" size="md">
                <Trophy className="w-4 h-4" />
                <span>Create Tournament</span>
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
