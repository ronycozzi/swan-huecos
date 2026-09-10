import type { ReactNode } from 'react';

export type SemanticTone = 'success' | 'warning' | 'danger' | 'neutral';

/**
 * One tone vocabulary for the whole app — booking slot states, appointment
 * status, form validation and toasts all resolve to one of these four, then
 * pick their own label text. Never depend on color alone: every consumer
 * pairs this with text. Badge renders an icon by DEFAULT (`icon = true`)
 * but callers can opt out — next-appointment-card.tsx does, because its
 * label already says everything. Colour is never the only signal either
 * way, but don't read the icon as guaranteed.
 */
export const toneClasses: Record<SemanticTone, string> = {
  success: 'text-success bg-success-surface border-success/30',
  warning: 'text-warning bg-warning-surface border-warning/30',
  danger: 'text-danger bg-danger-surface border-danger/30',
  neutral: 'text-neutral bg-neutral-surface border-neutral/30',
};

const tonePaths: Record<SemanticTone, ReactNode> = {
  success: <path d="M4 8.5L6.5 11L12 5" strokeLinecap="round" strokeLinejoin="round" />,
  warning: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5v3l2 1.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  danger: <path d="M5 5L11 11M11 5L5 11" strokeLinecap="round" strokeLinejoin="round" />,
  neutral: (
    <path
      d="M10.5 9.6A4.5 4.5 0 116.4 5.5a3.6 3.6 0 004.1 4.1z"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
};

export function StatusIcon({ tone, className }: { tone: SemanticTone; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className ?? 'h-3.5 w-3.5'}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      aria-hidden="true"
    >
      {tonePaths[tone]}
    </svg>
  );
}
