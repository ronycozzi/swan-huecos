import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

import { cn } from '@/lib/cn';

type CheckboxProps = {
  /**
   * ReactNode, not string: the booking consent checkbox has to link to the
   * privacy policy it refers to, and a label that names a document without
   * letting you open it isn't informed consent. A link placed inside must
   * stop click propagation — otherwise activating it also toggles the box
   * (label activation behaviour) and the visitor silently un-consents by
   * reading the terms.
   */
  label: ReactNode;
  error?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'>;

export function Checkbox({ label, error, id, className, ...props }: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  const errorId = `${checkboxId}-error`;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={checkboxId} className="flex items-start gap-3">
        <input
          id={checkboxId}
          type="checkbox"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent-champagne)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
          {...props}
        />
        <span className="text-sm text-text-secondary">{label}</span>
      </label>
      {error ? (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
