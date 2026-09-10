import { describe, expect, it } from 'vitest';

import {
  APPOINTMENT_STATUS_LABELS,
  appointmentStatusLabel,
  appointmentStatusLabels,
} from './appointment-status';
import { weekdayLabel, weekdayLabels } from './weekday-labels';

describe('locale-aware shared labels', () => {
  it('keeps Spanish constants backwards-compatible while providing English appointment labels', () => {
    expect(APPOINTMENT_STATUS_LABELS.pending).toBe('Pendiente');
    expect(appointmentStatusLabel('pending', 'en')).toBe('Pending');
    expect(appointmentStatusLabel('unknown', 'en')).toBe('unknown');
    expect(appointmentStatusLabels('en').cancelled_by_client).toBe('Cancelled (client)');
  });

  it('uses the business weekday index consistently in both languages', () => {
    expect(weekdayLabel(0)).toBe('Domingo');
    expect(weekdayLabel(0, 'en')).toBe('Sunday');
    expect(weekdayLabels('en')[6]).toBe('Saturday');
    expect(weekdayLabel(7, 'en')).toBe('');
  });
});
