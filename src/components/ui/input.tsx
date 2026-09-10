import { useId, type InputHTMLAttributes } from 'react';

import { cn } from '@/lib/cn';
import { FieldShell } from '@/components/ui/field-shell';
import { controlHeightClass, controlTextClass, type ControlSize } from '@/components/ui/control-size';

type InputProps = {
  label: string;
  error?: string;
  hint?: string;
  size?: ControlSize;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>;

export function Input({
  label,
  error,
  hint,
  size = 'md',
  id,
  required,
  className,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <FieldShell label={label} htmlFor={inputId} required={required} error={error} hint={hint} className={className}>
      {(describedBy) => (
        <input
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            'w-full border bg-transparent px-3.5 font-body text-text-primary transition-colors duration-200',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark',
            controlHeightClass[size],
            controlTextClass[size],
            error ? 'border-danger' : 'border-border focus:border-champagne-dark',
          )}
          {...props}
        />
      )}
    </FieldShell>
  );
}
