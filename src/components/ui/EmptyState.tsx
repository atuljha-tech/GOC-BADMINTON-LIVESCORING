import React from 'react';
import { Card } from './Card';
import { ShuttlecockSvg } from './ShuttleIcon';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center text-center py-12 px-6 border-dashed border-2 border-[#17182C]/15 bg-white/80">
      <div className="w-16 h-16 rounded-full bg-[#E6E1F6] flex items-center justify-center mb-4">
        <ShuttlecockSvg className="w-9 h-9" />
      </div>
      <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#17182C]">
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm text-[#17182C]/70">{description}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </Card>
  );
}
