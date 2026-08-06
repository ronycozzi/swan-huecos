import { useId, type InputHTMLAttributes } from 'react';

import { cn } from '@/lib/cn';

type CheckboxProps = {
  label: string;
  error?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'>;

export function Checkbox({ label, error, id, className, ...props }: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={checkboxId} className="flex items-start gap-3">
        <input
          id={checkboxId}
          type="checkbox"
          aria-invalid={Boolean(error)}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent-champagne)]"
          {...props}
        />
        <span className="text-sm text-text-secondary">{label}</span>
      </label>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}
