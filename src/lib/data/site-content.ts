/**
 * Copy editable en el futuro desde /admin/contenido. Los campos marcados
 * "[Completar]" son placeholders explícitos — no se inventan datos de
 * negocio reales (dirección, teléfono, redes) hasta recibir la información.
 */
export const siteContent = {
  brand: {
    name: 'Swan Estética',
  },
  nav: [
    { label: 'Servicios', href: '#servicios' },
    { label: 'Nosotros', href: '#nosotros' },
    { label: 'Reservas', href: '#reservas' },
  ],
  hero: {
    title: 'Bienestar que se siente. Belleza que se refleja.',
    subtitle:
      'Tratamientos faciales y corporales, pilates, uñas y pestañas en un espacio creado para cuidarte.',
    ctaPrimary: 'Reservar turno',
    ctaSecondary: 'Descubrir servicios',
  },
  nosotros: {
    eyebrow: 'Nosotros',
    title: 'Un espacio pensado para el cuidado, no para el apuro.',
    paragraphs: [
      'Swan Estética nace como un espacio de atención personalizada, donde cada tratamiento se piensa según la persona que lo recibe.',
      'Trabajamos con productos profesionales y protocolos claros, en un ambiente cuidado para que el tiempo que pasás acá sea, en sí mismo, parte del bienestar.',
    ],
  },
  profesionales: {
    eyebrow: 'Profesionales',
    title: 'Elegí con quién reservar — o dejá que nosotros lo resolvamos.',
    description:
      'Cada servicio puede reservarse con una profesional específica o con "cualquier profesional disponible".',
  },
  reservas: {
    eyebrow: 'Reservas',
    title: 'Así se ve la disponibilidad real.',
    description:
      'Esta es una vista previa del sistema de reservas. La disponibilidad en tiempo real, con horarios reales por profesional, se activa en la próxima etapa del proyecto.',
  },
  footer: {
    whatsapp: '[Completar: número de WhatsApp]',
    instagram: '[Completar: @usuario de Instagram]',
    address: '[Completar: dirección]',
    hours: '[Completar: horarios de atención]',
    legalNote:
      'Política de privacidad y términos de reserva — [Completar antes de publicar].',
  },
} as const;

export const calendarLegend = [
  {
    state: 'available' as const,
    label: 'Disponible',
    description: 'El horario está abierto y puede reservarse.',
  },
  {
    state: 'pending' as const,
    label: 'Pendiente',
    description: 'Hay una reserva en proceso o retenida temporalmente en este horario.',
  },
  {
    state: 'busy' as const,
    label: 'Ocupado',
    description: 'El horario ya fue reservado o está fuera de disponibilidad.',
  },
  {
    state: 'closed' as const,
    label: 'No laborable',
    description: 'La profesional no trabaja o la estética está cerrada.',
  },
];
