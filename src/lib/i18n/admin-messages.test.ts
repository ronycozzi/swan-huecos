import { describe, expect, it } from 'vitest';

import { adminWeekdayLabels, localizeAdminActionError } from './admin-messages';

describe('admin action error localization', () => {
  it('keeps legacy Spanish action responses unchanged', () => {
    const message = 'Elegí un servicio.';
    expect(localizeAdminActionError(message, 'es')).toBe(message);
  });

  it('keeps calendar headers Monday-first in both languages', () => {
    expect(adminWeekdayLabels('es')[0]).toBe('Lun');
    expect(adminWeekdayLabels('en')[0]).toBe('Mon');
    expect(adminWeekdayLabels('en')[6]).toBe('Sun');
  });

  it('localizes exact form validation responses in English', () => {
    expect(localizeAdminActionError('Ese horario ya está ocupado. Elegí otro.', 'en')).toBe(
      'That time is already taken. Choose another one.',
    );
    expect(
      localizeAdminActionError(
        'La imagen tiene dimensiones demasiado grandes. Usá una de hasta 12.000 px y 50 megapíxeles.',
        'en',
      ),
    ).toContain('12,000 px');
  });

  it('localizes parameterized schedule validations and affected-booking warnings', () => {
    expect(localizeAdminActionError('Falta el horario de Miércoles.', 'en')).toBe(
      'Opening hours are missing for Wednesday.',
    );
    expect(
      localizeAdminActionError(
        'Hay 2 turnos ya reservado que quedan fuera del horario nuevo. No se cancelan solos: van a seguir agendados en un horario en el que la web dice que están cerrados. Revisalos en el Calendario, o guardá igual si ya lo resolviste.',
        'en',
      ),
    ).toContain('2 booked appointments outside the new hours');
  });
});
