import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost';
type Size = 'md' | 'sm';
/** Only meaningful on `variant="secondary"` — recolors the outline to match
 * the app-wide semantic tone vocabulary (see status-indicator.tsx) instead
 * of the neutral default. Used by compact row-action buttons (admin tables)
 * that previously hand-rolled this exact styling per file. */
type Tone = 'champagne' | 'success' | 'warning' | 'danger';

type CommonProps = {
  variant?: Variant;
  size?: Size;
  tone?: Tone;
  children: ReactNode;
  className?: string;
};

const base =
  'group relative inline-flex items-center justify-center gap-2 rounded-sm ' +
  'font-body font-medium tracking-[0.01em] ' +
  'transition-[color,background-color,border-color,transform] duration-300 ease-[var(--ease-fluid)] active:scale-[0.97] ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark ' +
  'disabled:pointer-events-none disabled:opacity-50';

const sizes: Record<Size, string> = {
  md: 'px-7 py-3.5 text-[0.9375rem]',
  // ~32px effective height — denser than `md` (admin tables pack several
  // of these per row) but still meaningfully easier to hit than the
  // ~24-26px the hand-rolled row-action buttons used before (flagged in
  // the Phase 2 audit).
  sm: 'px-3 py-2 text-xs leading-none',
};

const toneOutline: Record<Tone, string> = {
  champagne: 'border-champagne-dark/40 text-champagne-dark hover:bg-champagne-soft',
  success: 'border-success/40 text-success hover:bg-success-surface',
  warning: 'border-warning/40 text-warning hover:bg-warning-surface',
  danger: 'border-danger/40 text-danger hover:bg-danger-surface',
};

function getVariantClasses(variant: Variant, tone: Tone | undefined): string {
  if (variant === 'primary') return 'bg-champagne-dark text-bg-primary hover:bg-champagne-dark-hover';
  if (variant === 'ghost') {
    return 'px-0 py-1 text-text-primary underline-offset-4 hover:text-champagne-dark';
  }
  return cn(
    'border',
    tone ? toneOutline[tone] : 'border-border-strong text-text-primary hover:border-champagne-dark',
  );
}

/** Same visual output as `<Button>`, for the rare case that needs a real
 * `next/link` (client-side nav) instead of the plain `<a>` this component
 * renders — e.g. an "Editar" row action pointing at another admin route. */
export function buttonClasses({
  variant = 'secondary',
  size = 'md',
  tone,
  className,
}: {
  variant?: Variant;
  size?: Size;
  tone?: Tone;
  className?: string;
} = {}): string {
  const sizeClasses = variant === 'ghost' ? '' : sizes[size];
  return cn(base, sizeClasses, getVariantClasses(variant, tone), className);
}

type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & { href?: undefined };

type ButtonAsLink = CommonProps & {
  href: string;
  target?: string;
  rel?: string;
  onClick?: () => void;
};

type ButtonProps = ButtonAsButton | ButtonAsLink;

export function Button({
  variant = 'primary',
  size = 'md',
  tone,
  children,
  className,
  ...props
}: ButtonProps) {
  // Ghost owns its own compact padding — the size scale doesn't apply to it.
  const sizeClasses = variant === 'ghost' ? '' : sizes[size];
  const classes = cn(base, sizeClasses, getVariantClasses(variant, tone), className);

  if ('href' in props && props.href) {
    const { href, target, rel, onClick } = props;
    return (
      <a href={href} target={target} rel={rel} onClick={onClick} className={classes}>
        <ButtonContent variant={variant}>{children}</ButtonContent>
      </a>
    );
  }

  const buttonProps = props as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button {...buttonProps} className={classes}>
      <ButtonContent variant={variant}>{children}</ButtonContent>
    </button>
  );
}

function ButtonContent({ variant, children }: { variant: Variant; children: ReactNode }) {
  // Keep primary/secondary labels in a real paint layer. A bare text node
  // inside the fixed, backdrop-filtered header intermittently disappeared
  // in Chromium while scrolling over the animated booking section even
  // though the link, background and accessible name remained present.
  if (variant !== 'ghost') return <span className="relative z-10">{children}</span>;
  return (
    <>
      <span>{children}</span>
      <span
        aria-hidden
        className="inline-block transition-transform duration-300 ease-[var(--ease-fluid)] group-hover:translate-x-1"
      >
        →
      </span>
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-100 bg-current transition-transform duration-300 group-hover:scale-x-0"
      />
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-px origin-right scale-x-0 bg-champagne-dark transition-transform duration-300 group-hover:scale-x-100"
      />
    </>
  );
}
