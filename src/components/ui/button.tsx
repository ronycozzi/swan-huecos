import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost';

type CommonProps = {
  variant?: Variant;
  children: ReactNode;
  className?: string;
};

const base =
  'group relative inline-flex items-center justify-center gap-2 rounded-[3px] px-7 py-3.5 ' +
  'font-body text-[0.9375rem] font-medium tracking-[0.01em] ' +
  'transition-[color,background-color,border-color,transform] duration-300 ease-[var(--ease-fluid)] active:scale-[0.97] ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark ' +
  'disabled:pointer-events-none disabled:opacity-50';

const variants: Record<Variant, string> = {
  primary: 'bg-champagne-dark text-bg-primary hover:bg-[#4a4038]',
  secondary: 'border border-border-strong text-text-primary hover:border-champagne-dark',
  ghost: 'px-0 py-1 text-text-primary underline-offset-4 hover:text-champagne-dark',
};

type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & { href?: undefined };

type ButtonAsLink = CommonProps & {
  href: string;
  target?: string;
  rel?: string;
  onClick?: () => void;
};

type ButtonProps = ButtonAsButton | ButtonAsLink;

export function Button({ variant = 'primary', children, className, ...props }: ButtonProps) {
  const classes = cn(base, variants[variant], className);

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
  if (variant !== 'ghost') return <>{children}</>;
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
