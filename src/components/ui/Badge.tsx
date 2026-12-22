import React from 'react';
import { cn } from '@/lib/utils/cn';

type BadgeVariant = 'lime' | 'blue' | 'coral' | 'navy' | 'lavender' | 'neutral' | 'live';

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  const styles: Record<BadgeVariant, string> = {
    lime: 'bg-[#C9F34B] text-[#17182C] border border-[#17182C]/15',
    live: 'bg-[#C9F34B] text-[#17182C] border border-[#17182C]/20 shadow-sm',
    blue: 'bg-[#2638C7] text-white border border-[#2638C7]',
    coral: 'bg-[#F16C50] text-white border border-[#F16C50]',
    navy: 'bg-[#17182C] text-white border border-[#17182C]',
    lavender: 'bg-[#E6E1F6] text-[#17182C] border border-[#17182C]/10',
    neutral: 'bg-[#F5F2E8] text-[#17182C] border border-[#17182C]/15',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tracking-wide whitespace-nowrap',
        styles[variant],
        className
      )}
    >
      {variant === 'live' && (
        <span className="h-2 w-2 rounded-full bg-[#F16C50] animate-pulse" aria-hidden="true" />
      )}
      {children}
    </span>
  );
}
