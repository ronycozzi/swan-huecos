export type ControlSize = 'sm' | 'md' | 'lg';

/** Shared height scale for Input and Select. Textarea sizes by rows/padding
 * instead, and Button keeps its own padding scale — so this is NOT the
 * single source of truth for every control, despite the name. */
export const controlHeightClass: Record<ControlSize, string> = {
  sm: 'h-[var(--control-height-sm)]',
  md: 'h-[var(--control-height-md)]',
  lg: 'h-[var(--control-height-lg)]',
};

export const controlTextClass: Record<ControlSize, string> = {
  sm: 'text-[0.8125rem]',
  md: 'text-sm',
  lg: 'text-base',
};
