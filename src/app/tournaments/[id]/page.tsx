'use client';

import React, { Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useGocData } from '@/lib/storage/context';
import { TournamentDashboard } from '@/components/tournaments/TournamentDashboard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ArrowLeft } from 'lucide-react';

function TournamentDetailContent() {
  const params = useParams<{ id: string }>();
  const { isHydrated, tournaments } = useGocData();

  const tournament = useMemo(
    () => tournaments.find((t) => t.id === params.id),
    [tournaments, params.id]
  );

  if (!isHydrated) {
    return <Card className="h-72 animate-pulse bg-white/60" />;
  }

  if (!tournament) {
    return (
      <EmptyState
        title="Tournament Not Found"
        description="This tournament could not be found or was deleted."
        action={
          <Link href="/tournaments">
            <Button variant="primary">Back to Tournaments</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="no-print">
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#17182C] border border-[#17182C]/10 hover:border-[#2638C7]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Tournaments</span>
        </Link>
      </div>
      <TournamentDashboard tournament={tournament} />
    </div>
  );
}

export default function TournamentDetailPage() {
  return (
    <Suspense fallback={<Card className="h-72 animate-pulse bg-white/60" />}>
      <TournamentDetailContent />
    </Suspense>
  );
}
