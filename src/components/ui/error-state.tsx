import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { StatusIcon } from '@/components/ui/status-indicator';

type ErrorStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/** For recoverable failures the user needs to act on — booking conflicts, failed loads. */
export function ErrorState({ title, description, action, className }: ErrorStateProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 border border-danger/30 bg-danger-surface px-4 py-3.5',
        className,
      )}
      role="alert"
    >
      <StatusIcon tone="danger" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
      <div>
        <p className="text-sm font-semibold text-danger">{title}</p>
        {description ? <p className="mt-0.5 text-sm text-danger/90">{description}</p> : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </div>
  );
}
