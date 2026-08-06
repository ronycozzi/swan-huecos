import { cn } from '@/lib/cn';

type SkeletonProps = {
  className?: string;
};

/**
 * Pulse animation is neutralized globally under prefers-reduced-motion
 * (see globals.css) — no extra handling needed here.
 */
export function Skeleton({ className }: SkeletonProps) {
  return <div className={cn('animate-pulse bg-border-strong/60', className)} aria-hidden="true" />;
}
