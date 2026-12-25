'use client';

import React, { Suspense, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Eye,
  History,
  LayoutDashboard,
  LogOut,
  Medal,
  Menu,
  Settings,
  Swords,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useGocData } from '@/lib/storage/context';
import { useAuth } from '@/components/auth/AuthGate';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/matches', label: 'Individual Match', icon: Swords },
  { href: '/tournaments', label: 'Tournaments', icon: Trophy },
  { href: '/leaderboards', label: 'Leaderboards', icon: Medal },
  { href: '/history', label: 'Match History', icon: History },
  { href: '/badminton-rules', label: 'Badminton Rules', icon: BookOpen },
  { href: '/settings', label: 'Settings', icon: Settings },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') {
    return pathname === '/' || pathname === '/dashboard';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavigationChrome() {
  const pathname = usePathname() || '/';
  const { tournaments, individualMatches } = useGocData();
  const { isScorer, switchToScorerLogin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const liveCount =
    individualMatches.filter((m) => m.status === 'live').length +
    tournaments.reduce(
      (sum, t) =>
        sum +
        t.fixtures.filter((f) => f.status === 'live').length +
        (t.finalFixture?.status === 'live' ? 1 : 0),
      0
    );

  return (
    <header className="no-print sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2">
      <div className="mx-auto max-w-7xl relative">
        <div className="rounded-full bg-white/95 backdrop-blur-md border-2 border-[#17182C]/10 shadow-lg shadow-[#17182C]/5 px-3 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand */}
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink group"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden bg-[#17182C] border-2 border-[#2638C7]/25 shadow-sm group-hover:scale-105 transition-transform shrink-0">
              <Image
                src="/goc-logo.jpg"
                alt="GOC Badminton Tournament Logo"
                width={40}
                height={40}
                className="w-full h-full object-cover"
                priority
              />
            </div>
            <div className="leading-none min-w-0">
              <span className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-[#17182C] truncate block">
                GOC <span className="text-[#2638C7]">SPORTS</span>
              </span>
              <span className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#F16C50]">
                Badminton Live
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Pills */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-3 xl:px-3.5 py-2 text-xs xl:text-sm font-bold transition-all whitespace-nowrap',
                    active
                      ? 'bg-[#C9F34B] text-[#17182C] shadow-xs border border-[#17182C]/15'
                      : 'text-[#17182C]/75 hover:text-[#17182C] hover:bg-[#F5F2E8]'
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Role/Live/CTA + Mobile Top-Right Menu Button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {liveCount > 0 && (
              <Link
                href="/tournaments"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C9F34B] border border-[#17182C]/15 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-extrabold text-[#17182C] shadow-xs hover:brightness-95 whitespace-nowrap"
              >
                <span className="h-2 w-2 rounded-full bg-[#F16C50] animate-pulse shrink-0" />
                <span>{liveCount} LIVE</span>
              </Link>
            )}

            {isScorer ? (
              <>
                {liveCount === 0 && (
                  <Link
                    href="/matches?new=1"
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#2638C7] text-white px-4 py-2 text-xs font-bold hover:bg-[#1e2ea6] transition-colors whitespace-nowrap"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>Quick Match</span>
                  </Link>
                )}
                <span className="hidden xl:inline-flex items-center gap-1 rounded-full bg-[#F16C50]/15 text-[#F16C50] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap">
                  <UserCheck className="w-3 h-3" />
                  Scorer
                </span>
              </>
            ) : (
              <button
                type="button"
                onClick={switchToScorerLogin}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#E6E1F6] hover:bg-[#2638C7] text-[#17182C] hover:text-white px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
                title="Currently viewing in read-only mode — click to sign in as Scorer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Viewer</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void logout()}
              title="Switch Role / Sign Out"
              aria-label="Sign out"
              className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F5F2E8] hover:bg-red-50 text-[#17182C]/70 hover:text-red-600 border border-[#17182C]/10 cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Mobile / Tablet Top-Right Hamburger Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-full bg-[#17182C] text-white px-3.5 py-2 text-xs font-extrabold shadow-sm cursor-pointer hover:bg-[#252745] transition-colors"
            >
              {mobileMenuOpen ? (
                <>
                  <X className="w-4 h-4 text-[#C9F34B]" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <Menu className="w-4 h-4 text-[#C9F34B]" />
                  <span>Menu</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Top-Right Dropdown Menu Panel */}
        {mobileMenuOpen && (
          <>
            <div
              className="lg:hidden fixed inset-0 z-30 bg-[#17182C]/25 backdrop-blur-[1px]"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="Mobile navigation"
              className="lg:hidden absolute right-0 top-[calc(100%+10px)] z-40 w-full max-w-xs max-h-[calc(100dvh-90px)] overflow-y-auto rounded-[28px] bg-[#17182C] text-white p-3 shadow-2xl shadow-[#17182C]/35 border-2 border-white/15 space-y-1.5"
            >
              <div className="px-3 py-1.5 flex items-center justify-between border-b border-white/10 mb-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#C9F34B]">
                  All Pages
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-white/75">
                  {isScorer ? (
                    <>
                      <UserCheck className="w-3 h-3 text-[#F16C50]" />
                      Scorer
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3 text-[#C9F34B]" />
                      Viewer
                    </>
                  )}
                </span>
              </div>

              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-all',
                      active
                        ? 'bg-[#C9F34B] text-[#17182C]'
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {active && (
                      <span className="text-[10px] font-extrabold uppercase">Active</span>
                    )}
                  </Link>
                );
              })}

              <div className="pt-2 mt-1 border-t border-white/10 space-y-1.5">
                {isScorer ? (
                  <Link
                    href="/matches?new=1"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-[#2638C7] hover:bg-[#1e2ea6] text-white py-2.5 px-4 text-xs font-extrabold transition-colors"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Start Quick Match</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      switchToScorerLogin();
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#F16C50] hover:bg-[#de593d] text-white py-2.5 px-4 text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Sign In as Scorer</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void logout();
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white/10 hover:bg-red-500/20 text-white/85 hover:text-red-200 py-2 px-4 text-xs font-extrabold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isScorer ? 'Sign Out / Switch Role' : 'Switch Role'}</span>
                </button>
              </div>
            </nav>
          </>
        )}
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F2E8]">
      <Suspense
        fallback={
          <div className="h-16 mx-auto max-w-7xl w-full px-6 pt-3">
            <div className="h-14 rounded-full bg-white/80 animate-pulse" />
          </div>
        }
      >
        <NavigationChrome />
      </Suspense>

      <main className="flex-1 mx-auto w-full min-w-0 max-w-7xl px-3 sm:px-6 pt-4 pb-12">
        {children}
      </main>
    </div>
  );
}
