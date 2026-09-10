import { useId, type TextareaHTMLAttributes } from 'react';

import { cn } from '@/lib/cn';
import { FieldShell } from '@/components/ui/field-shell';

type TextareaProps = {
  label: string;
  error?: string;
  hint?: string;
} & TextareaHTMLAttributes<HTMLTextAreaElement>;

export function Textarea({
  label,
  error,
  hint,
  id,
  required,
  className,
  rows = 3,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;

  return (
    <FieldShell label={label} htmlFor={textareaId} required={required} error={error} hint={hint} className={className}>
      {(describedBy) => (
        <textarea
          id={textareaId}
          required={required}
          rows={rows}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            'w-full border bg-transparent px-3.5 py-2.5 font-body text-sm text-text-primary transition-colors duration-200',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark',
            error ? 'border-danger' : 'border-border focus:border-champagne-dark',
          )}
          {...props}
        />
      )}
    </FieldShell>
  );
}
