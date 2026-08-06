import { cn } from '@/lib/cn';
import { StatusIcon, toneClasses, type SemanticTone } from '@/components/ui/status-indicator';

type BadgeProps = {
  tone: SemanticTone;
  children: string;
  className?: string;
  /** Icons are the accessible default — only drop it when the label already says everything. */
  icon?: boolean;
};

/** Compact inline status marker for tables and lists. */
export function Badge({ tone, children, className, icon = true }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 border px-2.5 py-1 font-body text-[0.6875rem] font-semibold uppercase tracking-[0.04em]',
        toneClasses[tone],
        className,
      )}
    >
      {icon ? <StatusIcon tone={tone} className="h-3 w-3" /> : null}
      {children}
    </span>
  );
}
