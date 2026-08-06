import type { SemanticTone } from '@/components/ui/status-indicator';

export const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  cancelled_by_client: 'Cancelado (clienta)',
  cancelled_by_staff: 'Cancelado (staff)',
  completed: 'Completado',
  no_show: 'No-show',
  expired: 'Expirado',
};

export const APPOINTMENT_STATUS_TONE: Record<string, SemanticTone> = {
  pending: 'warning',
  confirmed: 'success',
  completed: 'success',
  no_show: 'danger',
  cancelled_by_client: 'neutral',
  cancelled_by_staff: 'neutral',
  expired: 'neutral',
};

export const ACTIVE_APPOINTMENT_STATUSES = ['pending', 'confirmed'] as const;
