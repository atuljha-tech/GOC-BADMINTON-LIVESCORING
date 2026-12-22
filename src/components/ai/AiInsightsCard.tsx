'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { InsightContextType } from '@/lib/ai/build-summary';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AlertCircle, RefreshCw, Sparkles } from 'lucide-react';

interface InsightResult {
  headline: string;
  highlightStat: string;
  bullets: string[];
  generatedAt: string;
}

export function AiInsightsCard({
  title = 'AI Insights',
  contextType,
  summary,
  contextKey,
}: {
  title?: string;
  contextType: InsightContextType;
  summary: Record<string, unknown>;
  /** Changes when switching match/tournament/tab so a fresh insight loads automatically */
  contextKey: string;
}) {
  const [insight, setInsight] = useState<InsightResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contextType, summary }),
      });
      const json = (await res.json()) as InsightResult & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `Failed (${res.status})`);
      }
      setInsight(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load AI insights.');
    } finally {
      setLoading(false);
    }
  }, [contextType, summary]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      await fetchInsights();
    });
    return () => {
      active = false;
    };
    // Only auto-fetch when switching contextKey (user clicks Regenerate for manual updates)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextKey]);

  return (
    <Card tone="lavender" className="p-5 sm:p-6 border-2 border-[#2638C7]/15">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#2638C7] text-[#C9F34B] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-xl font-extrabold uppercase text-[#17182C] leading-none">
                {title}
              </span>
              <Badge variant="lime" className="text-[10px] py-0.5 px-2">
                GROQ AI
              </Badge>
            </div>
            <span className="text-[11px] font-semibold text-[#17182C]/60">
              Advisory analysis from live data • Does not modify scores or rankings
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {insight?.highlightStat && !loading && (
            <Badge variant="navy">{insight.highlightStat}</Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            className="bg-white"
            disabled={loading}
            onClick={() => void fetchInsights()}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Analyzing...' : 'Regenerate'}</span>
          </Button>
        </div>
      </div>

      {loading && !insight ? (
        <div className="space-y-2 py-2">
          <div className="h-5 w-2/3 rounded-full bg-white/70 animate-pulse" />
          <div className="h-4 w-full rounded-full bg-white/60 animate-pulse" />
          <div className="h-4 w-5/6 rounded-full bg-white/60 animate-pulse" />
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-white/90 border border-[#F16C50]/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#F16C50]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="coral" size="sm" onClick={() => void fetchInsights()}>
            Retry
          </Button>
        </div>
      ) : insight ? (
        <div className="space-y-2.5">
          <h3 className="font-display text-2xl font-extrabold uppercase text-[#2638C7] leading-tight">
            {insight.headline}
          </h3>
          <ul className="space-y-1.5">
            {insight.bullets.map((bullet, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs sm:text-sm font-semibold text-[#17182C]/85"
              >
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#F16C50] shrink-0" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
