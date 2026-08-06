import { cn } from '@/lib/cn';

type TagProps = {
  children: string;
  className?: string;
};

export function Tag({ children, className }: TagProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[3px] border border-border-strong px-2.5 py-1',
        'font-body text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-secondary',
        className,
      )}
    >
      {children}
    </span>
  );
}
