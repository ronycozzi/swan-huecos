import { StatusIcon, toneClasses, type SemanticTone } from '@/components/ui/status-indicator';
import type { PublicLocale } from '@/lib/public-i18n';

export type VisualSlotState = 'available' | 'pending' | 'busy' | 'closed';

/** Domain vocabulary for booking slots, mapped onto the app-wide tone system. */
export const slotTone: Record<VisualSlotState, SemanticTone> = {
  available: 'success',
  pending: 'warning',
  busy: 'danger',
  closed: 'neutral',
};

export const slotLabels: Record<VisualSlotState, Record<PublicLocale, string>> = {
  available: { es: 'Disponible', en: 'Available' },
  pending: { es: 'Pendiente', en: 'Pending' },
  busy: { es: 'Ocupado', en: 'Booked' },
  closed: { es: 'No laborable', en: 'Unavailable' },
};

export const slotDescriptions: Record<VisualSlotState, Record<PublicLocale, string>> = {
  available: {
    es: 'El horario está abierto y puede reservarse.',
    en: 'This time is open and can be booked.',
  },
  pending: {
    es: 'Hay una reserva en proceso o retenida temporalmente en este horario.',
    en: 'A booking is in progress or this time is temporarily held.',
  },
  busy: {
    es: 'El horario ya fue reservado o está fuera de disponibilidad.',
    en: 'This time is already booked or outside availability.',
  },
  closed: {
    es: 'La profesional no trabaja o la estética está cerrada.',
    en: 'The professional is not working or the studio is closed.',
  },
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
