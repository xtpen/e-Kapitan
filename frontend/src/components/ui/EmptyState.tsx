import React from 'react';
import { Inbox } from 'lucide-react';

/*
 * What a list shows when it has nothing in it: an icon, what's missing, and what to do next.
 * `compact` for small cards (charts, report tables); the default for full lists and tables.
 * Give an `action` (a Button) when the person can fix it: "Clear filters", "Add an answer".
 */
export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: React.ReactNode;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}> = ({ icon = <Inbox />, title, hint, action, compact = false, className = '' }) => (
  <div role="status" className={`grid justify-items-center text-center ${compact ? 'gap-1 py-4' : 'gap-2 px-4 py-8'} ${className}`}>
    <span
      aria-hidden="true"
      className={`rounded-full bg-surface-muted text-muted grid place-items-center ${
        compact ? 'w-9 h-9 [&_svg]:w-[18px] [&_svg]:h-[18px]' : 'w-12 h-12 [&_svg]:w-6 [&_svg]:h-6'
      } [&_svg]:stroke-[1.8]`}
    >
      {icon}
    </span>
    <p className={`font-semibold text-ink ${compact ? 'text-meta' : ''}`}>{title}</p>
    {hint && <p className="text-meta text-muted max-w-[40ch]">{hint}</p>}
    {action && <div className="mt-1">{action}</div>}
  </div>
);
