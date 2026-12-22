'use client';

import React, { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  History,
  LayoutDashboard,
  Medal,
  Settings,
  Swords,
  Trophy,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useGocData } from '@/lib/storage/context';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { href: '/matches', label: 'Individual Match', shortLabel: 'Match', icon: Swords },
  { href: '/tournaments', label: 'Tournaments', shortLabel: 'Tourneys', icon: Trophy },
  { href: '/leaderboards', label: 'Leaderboards', shortLabel: 'Leaders', icon: Medal },
  { href: '/history', label: 'Match History', shortLabel: 'History', icon: History },
  { href: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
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
    <>
      {/* Top Desktop & Tablet Header */}
      <header className="no-print sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2">
        <div className="mx-auto max-w-7xl rounded-full bg-white/90 backdrop-blur-md border-2 border-[#17182C]/10 shadow-lg shadow-[#17182C]/5 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-[#17182C] border-2 border-[#2638C7]/25 shadow-sm group-hover:scale-105 transition-transform shrink-0">
              <Image
                src="/goc-logo.jpg"
                alt="GOC Badminton Tournament Logo"
                width={40}
                height={40}
                className="w-full h-full object-cover"
                priority
              />
            </div>
            <div className="leading-none">
              <span className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#17182C]">
                GOC <span className="text-[#2638C7]">SPORTS</span>
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-widest text-[#F16C50]">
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
                    'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-all',
                    active
                      ? 'bg-[#C9F34B] text-[#17182C] shadow-xs border border-[#17182C]/15'
                      : 'text-[#17182C]/75 hover:text-[#17182C] hover:bg-[#F5F2E8]'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Status Pill */}
          <div className="flex items-center gap-2 shrink-0">
            {liveCount > 0 ? (
              <Link
                href="/tournaments"
                className="inline-flex items-center gap-2 rounded-full bg-[#C9F34B] border border-[#17182C]/15 px-3.5 py-1.5 text-xs font-extrabold text-[#17182C] shadow-xs hover:brightness-95"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#F16C50] animate-pulse" />
                <span>{liveCount} LIVE</span>
              </Link>
            ) : (
              <Link
                href="/matches?new=1"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#2638C7] text-white px-4 py-2 text-xs font-bold hover:bg-[#1e2ea6] transition-colors"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Quick Match</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Floating Bottom Pill Nav (Sportbuddy inspired) */}
      <nav
        className="no-print lg:hidden fixed bottom-3 left-3 right-3 z-40 mx-auto max-w-xl"
        aria-label="Mobile navigation"
      >
        <div className="rounded-full bg-[#17182C] text-white p-1.5 shadow-2xl shadow-[#17182C]/35 border border-white/10 flex items-center justify-between gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex-1 flex flex-col sm:flex-row items-center justify-center gap-1 rounded-full py-2 px-2 text-[11px] sm:text-xs font-bold transition-all',
                  active
                    ? 'bg-[#C9F34B] text-[#17182C] shadow-sm'
                    : 'text-white/70 hover:text-white'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-[54px] sm:max-w-none">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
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

      <main className="flex-1 mx-auto w-full max-w-7xl px-3 sm:px-6 pt-4 pb-24 lg:pb-12">
        {children}
      </main>
    </div>
  );
}
