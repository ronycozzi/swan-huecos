import { useId } from 'react';

import { cn } from '@/lib/cn';

type RadioOption = { value: string; label: string; description?: string };

type RadioGroupProps = {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioOption[];
  required?: boolean;
  error?: string;
  className?: string;
};

export function RadioGroup({
  label,
  name,
  value,
  onChange,
  options,
  required,
  error,
  className,
}: RadioGroupProps) {
  const groupId = useId();

  return (
    <fieldset className={cn('flex flex-col gap-2', className)}>
      <legend className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-text-secondary">
        {label}
        {required ? <span className="text-champagne-dark"> *</span> : null}
      </legend>
      <div className="flex flex-col gap-2">
        {options.map((option) => {
          const optionId = `${groupId}-${option.value}`;
          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className="flex items-start gap-3 border border-border p-3 transition-colors duration-200 has-[:checked]:border-champagne-dark has-[:checked]:bg-champagne-soft"
            >
              <input
                id={optionId}
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                required={required}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-champagne)]"
              />
              <span>
                <span className="block text-sm text-text-primary">{option.label}</span>
                {option.description ? (
                  <span className="block text-xs text-text-secondary">{option.description}</span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </fieldset>
  );
}
