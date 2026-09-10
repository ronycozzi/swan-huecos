import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';

import { cn } from '@/lib/cn';
import { FieldShell } from '@/components/ui/field-shell';
import { controlHeightClass, controlTextClass, type ControlSize } from '@/components/ui/control-size';

type SelectProps = {
  label: string;
  error?: string;
  hint?: string;
  size?: ControlSize;
  children: ReactNode;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'>;

/**
 * Native <select> on purpose — full keyboard and screen-reader support for
 * free. A custom listbox would need to re-implement all of that; not
 * justified for the option lists this app actually has (services, statuses,
 * professionals).
 */
export function Select({
  label,
  error,
  hint,
  size = 'md',
  id,
  required,
  className,
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <FieldShell label={label} htmlFor={selectId} required={required} error={error} hint={hint} className={className}>
      {(describedBy) => (
        <div className="relative">
          <select
            id={selectId}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            className={cn(
              'w-full appearance-none border bg-transparent px-3.5 pr-9 font-body text-text-primary transition-colors duration-200',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark',
              controlHeightClass[size],
              controlTextClass[size],
              error ? 'border-danger' : 'border-border focus:border-champagne-dark',
            )}
            {...props}
          >
            {children}
          </select>
          <svg
            aria-hidden="true"
            viewBox="0 0 12 8"
            className="pointer-events-none absolute right-3.5 top-1/2 h-2 w-3 -translate-y-1/2 text-text-secondary"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path d="M1 1.5L6 6.5L11 1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}
    </FieldShell>
  );
}
