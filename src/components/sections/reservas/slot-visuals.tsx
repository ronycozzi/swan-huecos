import type { ReactNode } from 'react';

export type VisualSlotState = 'available' | 'pending' | 'busy' | 'closed';

export const slotLabels: Record<VisualSlotState, string> = {
  available: 'Disponible',
  pending: 'Pendiente',
  busy: 'Ocupado',
  closed: 'No laborable',
};

export const slotDescriptions: Record<VisualSlotState, string> = {
  available: 'El horario está abierto y puede reservarse.',
  pending: 'Hay una reserva en proceso o retenida temporalmente en este horario.',
  busy: 'El horario ya fue reservado o está fuera de disponibilidad.',
  closed: 'La profesional no trabaja o la estética está cerrada.',
};

export const slotColors: Record<VisualSlotState, string> = {
  available: 'text-state-available bg-state-available-surface border-state-available/30',
  pending: 'text-state-pending bg-state-pending-surface border-state-pending/30',
  busy: 'text-state-busy bg-state-busy-surface border-state-busy/30',
  closed: 'text-state-closed bg-state-closed-surface border-state-closed/30',
};

const paths: Record<VisualSlotState, ReactNode> = {
  available: <path d="M4 8.5L6.5 11L12 5" strokeLinecap="round" strokeLinejoin="round" />,
  pending: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5v3l2 1.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  busy: <path d="M5 5L11 11M11 5L5 11" strokeLinecap="round" strokeLinejoin="round" />,
  closed: (
    <path
      d="M10.5 9.6A4.5 4.5 0 116.4 5.5a3.6 3.6 0 004.1 4.1z"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
};

export function SlotStateIcon({ state, className }: { state: VisualSlotState; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className ?? 'h-3.5 w-3.5'}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      aria-hidden="true"
    >
      {paths[state]}
    </svg>
  );
}
