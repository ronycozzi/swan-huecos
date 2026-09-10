/**
 * Copy por defecto — se usa cuando no hay una fila en SiteContent para esa
 * sección (ver lib/queries/site-content.ts). Una vez editada desde
 * /admin/contenido, la fila de la base de datos gana. Los campos marcados
 * "[Completar]" son placeholders explícitos — no se inventan datos de
 * negocio reales (dirección, teléfono, redes) hasta recibir la información.
 */
export const siteContent = {
  /**
   * Lo único que hay que cambiar para poner el sitio a nombre de otra
   * estética. Todo lo demás —el <title>, la pestaña del panel, la imagen que
   * se comparte, los datos estructurados de Google, el mensaje de WhatsApp
   * que le llega a la clienta— lee de acá. Estaba escrito a mano en 17
   * lugares, así que renombrar significaba encontrarlos todos y era cuestión
   * de tiempo olvidarse de uno.
   */
  brand: {
    name: 'Swan Estética',
    /** La mitad derecha del <title>: "<marca> | <tagline>". */
    tagline: 'Tratamientos, Pilates y belleza',
  },
  nav: [
    { label: 'Servicios', href: '#servicios' },
    { label: 'Nosotros', href: '#nosotros' },
    { label: 'Reservas', href: '#reservas' },
  ],
  hero: {
    title: 'Un espacio. Muchas formas de cuidarte.',
    subtitle:
      'Tratamientos faciales y corporales, Pilates, uñas, pestañas y depilación definitiva con turnos online.',
    ctaPrimary: 'Elegir turno',
    ctaSecondary: 'Ver servicios',
  },
  nosotros: {
    eyebrow: 'Nosotros',
    title: 'Cuidado integral, con tiempo para vos.',
    paragraphs: [
      'Reunimos estética, movimiento y belleza para que encuentres distintas formas de cuidarte en un mismo lugar.',
      'Elegí el servicio, la profesional y el horario que mejor se adapten a vos. Antes de confirmar, vas a poder ver la duración orientativa y la disponibilidad real de cada propuesta.',
    ],
  },
  profesionales: {
    eyebrow: 'Profesionales',
    title: 'Conocé nuestro equipo.',
    description:
      'Podés elegir una profesional habilitada para el servicio o reservar con cualquier profesional disponible.',
  },
  footer: {
    whatsapp: '[Completar: número de WhatsApp]',
    instagram: '[Completar: @usuario de Instagram]',
    address: '[Completar: dirección]',
    hours: '[Completar: horarios de atención]',
    legalNote: 'Política de privacidad y términos de reserva — [Completar antes de publicar].',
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
