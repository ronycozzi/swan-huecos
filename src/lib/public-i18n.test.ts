import { describe, expect, it } from 'vitest';

import { siteContent } from '@/lib/data/site-content';
import type { Service } from '@/lib/data/types';
import {
  localizePublicContent,
  localizeQuoteEstimate,
  localizeService,
  publicPath,
} from '@/lib/public-i18n';

const facialService: Service = {
  id: 'service-1',
  slug: 'tratamientos-faciales',
  name: 'Tratamientos faciales',
  category: 'Rostro',
  shortDescription: 'Descripción breve.',
  fullDescription: 'Descripción larga.',
  benefits: ['Beneficio'],
  durationMinutes: 60,
  mode: 'individual',
  capacity: null,
  price: null,
  priceVisible: true,
  image: null,
  professionalIds: [],
  active: true,
  featured: false,
  displayOrder: 1,
};

describe('public i18n', () => {
  it('keeps Spanish canonical and maps English public equivalents', () => {
    expect(publicPath('es')).toBe('/');
    expect(publicPath('en')).toBe('/en');
    expect(publicPath('en', '/privacidad')).toBe('/en/privacidad');
  });

  it('uses reviewed English demo content without changing booking ids', () => {
    const service = localizeService(facialService, 'en');
    const content = localizePublicContent(siteContent, 'en');

    expect(service.id).toBe(facialService.id);
    expect(service.slug).toBe(facialService.slug);
    expect(service.name).toBe('Facial treatments');
    expect(content.hero.ctaPrimary).toBe('Choose an appointment');
    expect(content.profesionales.title).toBe('Meet our team.');
  });

  it('localizes quote-only dynamic demo names and descriptions', () => {
    const quote = localizeQuoteEstimate(
      {
        serviceName: 'Tratamientos faciales',
        durationMinutes: 60,
        price: 45000,
        addOns: [
          {
            id: 'add-on-1',
            name: 'Ritual de hidratación',
            description: 'Complemento demostrativo para el flujo de presupuesto.',
            price: 4500,
            durationMinutes: 0,
          },
        ],
      },
      'en',
    );

    expect(quote?.serviceName).toBe('Facial treatments');
    expect(quote?.addOns[0]).toMatchObject({
      name: 'Hydration ritual',
      description: 'Demo add-on for the quote flow.',
    });
  });
});
