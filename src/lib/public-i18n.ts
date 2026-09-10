import type { Locale } from '@/lib/i18n/locale-client';
import type { BookableProfessional, Professional, Service } from '@/lib/data/types';

/**
 * Public-facing translation helpers. The admin remains the source of truth
 * for the catalogue; these mappings make the supplied demo catalogue useful
 * in English without leaking a browser translation service or changing any
 * booking identifiers.
 */
export type PublicLocale = Locale;

export function publicText(locale: PublicLocale, spanish: string, english: string): string {
  return locale === 'en' ? english : spanish;
}

export function publicNavigation(locale: PublicLocale) {
  return locale === 'en'
    ? [
        { label: 'Services', href: '#servicios' },
        { label: 'About us', href: '#nosotros' },
        { label: 'Bookings', href: '#reservas' },
      ]
    : [
        { label: 'Servicios', href: '#servicios' },
        { label: 'Nosotros', href: '#nosotros' },
        { label: 'Reservas', href: '#reservas' },
      ];
}

export function publicPath(locale: PublicLocale, path: '/' | '/privacidad' = '/'): string {
  if (locale === 'es') return path;
  return path === '/' ? '/en' : `/en${path}`;
}

type EditablePublicContent = {
  hero: { title: string; subtitle: string; ctaPrimary: string; ctaSecondary: string };
  nosotros: { eyebrow: string; title: string; paragraphs: readonly string[] };
  profesionales: { eyebrow: string; title: string; description: string };
  footer: {
    whatsapp: string | null;
    instagram: string | null;
    address: string | null;
    hours: string | null;
    legalNote: string | null;
  };
};

/**
 * There is intentionally no automatic translation of owner-entered CMS
 * content. Until the owner has bilingual fields, the English route uses a
 * reviewed English version of the demo copy while retaining real contact
 * values (phone, address and social links) unchanged.
 */
export function localizePublicContent<T extends EditablePublicContent>(
  content: T,
  locale: PublicLocale,
): T {
  if (locale === 'es') return content;

  return {
    ...content,
    hero: {
      ...content.hero,
      title: 'One space. Many ways to care for yourself.',
      subtitle:
        'Facial and body treatments, Pilates, nails, lashes and laser hair removal with online booking.',
      ctaPrimary: 'Choose an appointment',
      ctaSecondary: 'View services',
    },
    nosotros: {
      ...content.nosotros,
      eyebrow: 'About us',
      title: 'Holistic care, with time for you.',
      paragraphs: [
        'We bring together aesthetics, movement and beauty so you can care for yourself in different ways, all in one place.',
        'Choose the service, professional and time that suit you best. Before confirming, you can review the estimated duration and real availability for each option.',
      ],
    },
    profesionales: {
      ...content.profesionales,
      eyebrow: 'Professionals',
      title: 'Meet our team.',
      description:
        'Choose a professional qualified for your service or book with any available professional.',
    },
    footer: {
      ...content.footer,
    },
  } as T;
}

type ServiceTranslation = Pick<
  Service,
  'name' | 'category' | 'shortDescription' | 'fullDescription' | 'benefits'
>;

const serviceTranslations: Record<string, ServiceTranslation> = {
  'tratamientos-faciales': {
    name: 'Facial treatments',
    category: 'Face',
    shortDescription:
      'Cleansing and hydration options designed around the needs of each skin type.',
    fullDescription:
      'A cosmetic care approach to cleanse and hydrate the face. Before your appointment, ask us which protocol is available and let us know if your skin is sensitive or under dermatological treatment.',
    benefits: [
      'Skin cleansing and preparation',
      'Cosmetic hydration',
      'Protocol confirmed for your skin',
    ],
  },
  'tratamientos-corporales': {
    name: 'Body treatments',
    category: 'Body',
    shortDescription:
      'Body-care sessions focused on wellbeing and relaxation, shaped around your goal.',
    fullDescription:
      'Body-care options may vary by technique, area and number of sessions. Before booking, ask us which option is available and what care it requires.',
    benefits: ['Individual attention', 'Area and goal confirmed with you', 'Clear estimated duration'],
  },
  pilates: {
    name: 'Pilates',
    category: 'Movement',
    shortDescription:
      'Small-group classes to work on strength, mobility, posture and body control.',
    fullDescription:
      'A guided practice that brings together breathing, control and movement. Classes include strength, flexibility and balance exercises with progressions for different levels.',
    benefits: ['Small groups', 'Progression for your level', 'Focus on posture and control'],
  },
  unas: {
    name: 'Nails',
    category: 'Hands and feet',
    shortDescription:
      'Manicures, semi-permanent polish, extensions and aesthetic care for hands and feet.',
    fullDescription:
      'Choose the service based on the result you want: manicure, pedicure, semi-permanent polish or extensions. Before your appointment, you can ask about designs, previous removal and maintenance.',
    benefits: ['Manicure and pedicure', 'Semi-permanent polish and extensions', 'Design of your choice'],
  },
  pestanas: {
    name: 'Lashes',
    category: 'Lash lifts and extensions',
    shortDescription:
      'Lash lifts or extensions to define curl, length or volume for the effect you want.',
    fullDescription:
      'A lash lift enhances the curl of your natural lashes; extensions add length and density. Before booking, tell us which technique you want and whether you have sensitivity, irritation or a history of reactions around the eyes.',
    benefits: ['Lash lifts', 'Extensions for your preferred effect', 'Maintenance based on the technique'],
  },
  'depilacion-definitiva': {
    name: 'Laser hair removal',
    category: 'Hair removal',
    shortDescription: 'Scheduled sessions to progressively reduce hair growth.',
    fullDescription:
      'A multi-session treatment designed to progressively reduce hair growth. Before your first appointment, ask us about available areas, the technology used, preparation and possible contraindications.',
    benefits: ['Multi-session treatment', 'Areas of your choice', 'Pre-appointment guidance'],
  },
};

export function localizeService(service: Service, locale: PublicLocale): Service {
  if (locale === 'es') return service;
  const translation = serviceTranslations[service.slug];
  return translation ? { ...service, ...translation } : service;
}

export function localizeServices(services: Service[], locale: PublicLocale): Service[] {
  return locale === 'es' ? services : services.map((service) => localizeService(service, locale));
}

type ProfessionalTranslation = Pick<Professional, 'specialty' | 'bio'>;

const professionalTranslations: Record<string, ProfessionalTranslation> = {
  'profesional-1': {
    specialty: 'Facial and body treatments',
    bio: 'Personalised care focused on gradual results and skin wellbeing.',
  },
  'profesional-2': {
    specialty: 'Nails and lashes',
    bio: 'Detail-oriented technique focused on lasting results and care for natural nails and lashes.',
  },
  'profesional-3': {
    specialty: 'Pilates',
    bio: 'Classes adapted to different levels, with individual postural guidance.',
  },
  'profesional-4': {
    specialty: 'Hair removal',
    bio: 'Hair-removal sessions with attention to preparation and care for every appointment.',
  },
};

const specialtyTranslations: Record<string, ProfessionalTranslation> = {
  'Tratamientos faciales y corporales': professionalTranslations['profesional-1']!,
  'Uñas y pestañas': professionalTranslations['profesional-2']!,
  Pilates: professionalTranslations['profesional-3']!,
  Depilación: professionalTranslations['profesional-4']!,
};

export function localizeProfessional<T extends Professional | BookableProfessional>(
  professional: T,
  locale: PublicLocale,
): T {
  if (locale === 'es') return professional;
  const translation =
    ('slug' in professional ? professionalTranslations[professional.slug] : undefined) ??
    specialtyTranslations[professional.specialty];
  return translation ? { ...professional, ...translation } : professional;
}

export function localizeProfessionals<T extends Professional | BookableProfessional>(
  professionals: T[],
  locale: PublicLocale,
): T[] {
  return locale === 'es'
    ? professionals
    : professionals.map((professional) => localizeProfessional(professional, locale));
}

const dynamicNameTranslations: Record<string, string> = {
  'Tratamientos faciales': 'Facial treatments',
  'Tratamientos corporales': 'Body treatments',
  'Uñas': 'Nails',
  'Pestañas': 'Lashes',
  'Depilación definitiva': 'Laser hair removal',
  'Ritual de hidratación': 'Hydration ritual',
};

export function localizeDynamicName(value: string, locale: PublicLocale): string {
  return locale === 'en' ? (dynamicNameTranslations[value] ?? value) : value;
}

export function localizeDynamicDescription(value: string | null, locale: PublicLocale): string | null {
  if (locale !== 'en' || value == null) return value;
  if (value === 'Complemento demostrativo para el flujo de presupuesto.') {
    return 'Demo add-on for the quote flow.';
  }
  return value;
}

type QuoteEstimate = {
  serviceName: string;
  durationMinutes: number;
  price: number | null;
  addOns: Array<{
    id: string;
    name: string;
    description: string | null;
    price: number;
    durationMinutes: number;
  }>;
};

export function localizeQuoteEstimate<T extends QuoteEstimate>(
  estimate: T | null,
  locale: PublicLocale,
): T | null {
  if (estimate == null || locale === 'es') return estimate;
  return {
    ...estimate,
    serviceName: localizeDynamicName(estimate.serviceName, locale),
    addOns: estimate.addOns.map((addOn) => ({
      ...addOn,
      name: localizeDynamicName(addOn.name, locale),
      description: localizeDynamicDescription(addOn.description, locale),
    })),
  } as T;
}
