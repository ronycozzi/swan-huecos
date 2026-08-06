import { StatusIcon, toneClasses, type SemanticTone } from '@/components/ui/status-indicator';

export type VisualSlotState = 'available' | 'pending' | 'busy' | 'closed';

/** Domain vocabulary for booking slots, mapped onto the app-wide tone system. */
export const slotTone: Record<VisualSlotState, SemanticTone> = {
  available: 'success',
  pending: 'warning',
  busy: 'danger',
  closed: 'neutral',
};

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
  available: toneClasses.success,
  pending: toneClasses.warning,
  busy: toneClasses.danger,
  closed: toneClasses.neutral,
};

export function SlotStateIcon({ state, className }: { state: VisualSlotState; className?: string }) {
  return <StatusIcon tone={slotTone[state]} className={className} />;
}
