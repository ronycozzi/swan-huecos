import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

type FieldShellProps = {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: (describedBy: string | undefined) => ReactNode;
};

/**
 * Shared label + error/hint chrome for Input, Select, Textarea — one place
 * that decides how a field announces itself and its validation state, so
 * every form in the app (public booking, admin CRUD) reads consistently.
 * Takes the field control as a render prop so it can wire aria-describedby
 * to the right id without each field re-deriving that logic.
 */
export function FieldShell({
  label,
  htmlFor,
  required,
  error,
  hint,
  className,
  children,
}: FieldShellProps) {
  const describedBy = error ? `${htmlFor}-error` : hint ? `${htmlFor}-hint` : undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-text-secondary"
      >
        {label}
        {required ? <span className="text-champagne-dark"> *</span> : null}
      </label>
      {children(describedBy)}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-xs text-text-secondary">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
