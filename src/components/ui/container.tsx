import type { ElementType, ReactNode } from 'react';

import { cn } from '@/lib/cn';

type ContainerProps = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
};

/** Editorial page margin: fluid padding instead of fixed breakpoint jumps. */
export function Container({ children, as: Tag = 'div', className }: ContainerProps) {
  return (
    <Tag
      className={cn('mx-auto w-full max-w-[1440px] px-[clamp(1.25rem,5vw,5rem)]', className)}
    >
      {children}
    </Tag>
  );
}
