import React from 'react';
import { cn } from '@/lib/utils/cn';

export function Card({
  children,
  className,
  interactive = false,
  tone = 'white',
}: {
  children?: React.ReactNode;
  className?: string;
  interactive?: boolean;
  tone?: 'white' | 'blue' | 'lime' | 'lavender' | 'navy' | 'cream' | 'coral';
}) {
  const tones = {
    white: 'bg-white text-[#17182C]',
    blue: 'bg-[#2638C7] text-white border-[#2638C7]',
    lime: 'bg-[#C9F34B] text-[#17182C] border-[#17182C]/15',
    lavender: 'bg-[#E6E1F6] text-[#17182C] border-[#17182C]/10',
    navy: 'bg-[#17182C] text-white border-[#17182C]',
    cream: 'bg-[#F5F2E8] text-[#17182C] border-[#17182C]/10',
    coral: 'bg-[#F16C50] text-white border-[#F16C50]',
  };

  return (
    <div
      className={cn(
        'neo-card p-5 sm:p-6',
        tones[tone],
        interactive && 'neo-card-interactive',
        className
      )}
    >
      {children}
    </div>
  );
}
