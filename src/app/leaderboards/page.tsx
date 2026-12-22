import { GlobalLeaderboards } from '@/components/leaderboard/GlobalLeaderboards';
import { Badge } from '@/components/ui/Badge';

export default function LeaderboardsPage() {
  return (
    <div className="space-y-6">
      <div>
        <Badge variant="lime" className="mb-2">
          RANKINGS &amp; STATS
        </Badge>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-[#17182C] leading-none">
          Leaderboards
        </h1>
        <p className="mt-1.5 text-sm text-[#17182C]/70">
          Cumulative points tables, Best Smasher leaders, and top-performing doubles pairs.
        </p>
      </div>
      <GlobalLeaderboards />
    </div>
  );
}
