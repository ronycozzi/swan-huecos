import type { ElementType, ReactNode } from 'react';

import { cn } from '@/lib/cn';

type CardProps = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** Subtle lift + shadow on hover — off by default, opt in per usage. */
  hoverLift?: boolean;
};

/** Flat, bordered surface — deliberately not glassmorphism, not shadow-heavy. */
export function Card({ children, as: Tag = 'div', className, hoverLift = false }: CardProps) {
  return (
    <Tag
      className={cn(
        'border border-border bg-surface transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-fluid)]',
        hoverLift && 'hover:-translate-y-1 hover:shadow-[0_18px_40px_-28px_rgba(37,37,35,0.35)]',
        className,
      )}
    >
      {children}
    </Tag>
  );
}
