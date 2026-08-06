export type ControlSize = 'sm' | 'md' | 'lg';

/** Shared height scale so Input/Select/Textarea/Button never drift apart. */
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
