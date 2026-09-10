import bcrypt from 'bcryptjs';

import { db } from '@/lib/db';
import { SEED_PROFESSIONAL_BIOS, SEED_SERVICE_COPY } from '@/lib/data/seed-copy';
import { isPlaceholder } from '@/lib/is-placeholder';
import { getSiteContent } from '@/lib/queries/site-content';
import { transportStatus } from '@/lib/notifications';
import { siteUrl } from '@/lib/site-url';
import { googleSiteVerification } from '@/lib/google-search-console';
import { requireAdmin } from '@/lib/auth/require-admin';
import { BUSINESS_TIME_ZONE } from '@/lib/business-time';
import type { Locale } from '@/lib/i18n/locale-client';

/** The account prisma/seed.ts creates, whose password is published in the README. */
export const SEED_ADMIN_EMAIL = 'admin@swanestetica.dev';
/** Same value as prisma/seed.ts. Already public — that is the whole problem. */
const SEED_ADMIN_PASSWORD = 'swan-admin-dev-2026';

/**
 * Exact bio strings the seed writes. Matched literally rather than by
 * heuristic: an admin can (and did) rename a professional to a real name
 * while leaving the invented bio underneath, which then reads as a claim
 * the salon never made about a real employee. Guessing at "does this bio
 * look invented?" would produce false accusations; comparing against the
 * strings this repo itself wrote cannot.
 */
const SEED_BIOS = new Set<string>(SEED_PROFESSIONAL_BIOS);

/**
 * Imported from lib/data/seed-copy.ts rather than re-typed here. The two
 * used to be hand-maintained copies and they drifted in both directions at
 * once: the seed grew a fourth professional bio this list never learned
 * about — so the blocker reported green while two active professionals
 * published an invented bio — and the service list still held two strings
 * from a service the seed had already deleted, so that check could never
 * fire. `seed-copy.test.ts` now fails if the seed writes copy that is not
 * registered.
 */
const SEED_SERVICE_COPY_SET = new Set<string>(SEED_SERVICE_COPY);

export type CheckSeverity = 'blocker' | 'warning';

export type ReadinessCheck = {
  id: string;
  title: string;
  /** What is wrong right now, or what "done" looks like. Never generic advice. */
  detail: string;
  severity: CheckSeverity;
  done: boolean;
  href?: string;
  hrefLabel?: string;
};

/**
 * What still stands between this build and a site that can be handed to
 * clients.
 *
 * This exists because most of what remained wasn't code — it was the
 * salon's own information, and nothing anywhere said so. The landing
 * suppresses unfilled placeholders (correctly), which means an unconfigured
 * site looks *finished* rather than empty: no address, no phone, no hours,
 * and no indication that anybody forgot. The most expensive gaps were the
 * silent ones.
 *
 * Every check below reads real state — a DB row, an env var — and names the
 * exact thing that is missing plus where to fix it. Nothing is inferred
 * from vibes, and nothing here can be satisfied by writing more code.
 */
export async function getLaunchReadiness(locale: Locale = 'es'): Promise<ReadinessCheck[]> {
  await requireAdmin();
  const text = (spanish: string, english: string) => (locale === 'en' ? english : spanish);
  const [content, professionals, services, businessHoursCount, adminUsers] = await Promise.all([
    getSiteContent(),
    db.professional.findMany({
      where: { active: true },
      select: { id: true, name: true, bio: true, image: true, visibleOnLanding: true },
    }),
    db.service.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        image: true,
        shortDescription: true,
        fullDescription: true,
        professionals: { where: { professional: { active: true } }, select: { professionalId: true } },
      },
    }),
    db.businessHours.count(),
    db.user.findMany({
      where: { active: true, role: 'admin' },
      select: { email: true, passwordHash: true },
    }),
  ]);

  const { footer } = content;
  const checks: ReadinessCheck[] = [];

  // ---- Acceso -------------------------------------------------------------

  /**
   * Checks the PASSWORD, not the email address.
   *
   * Matching on `email === SEED_ADMIN_EMAIL` made this check impossible to
   * satisfy from the product: it told the owner to go to /admin/cuenta, she
   * changed the password exactly as instructed, and the blocker stayed red
   * still asserting "su contraseña está publicada en el README" — by then
   * false. Creating a second account isn't possible from the panel either,
   * so the only way to clear it was a shell command.
   *
   * The published password is already public (README, docs/despliegue.md),
   * so comparing against it leaks nothing. One bcrypt compare per admin on
   * a page nobody loads in a loop.
   */
  const stillPublished = await Promise.all(
    adminUsers.map((user) => bcrypt.compare(SEED_ADMIN_PASSWORD, user.passwordHash).catch(() => false)),
  );
  const exposedAccounts = adminUsers.filter((_, index) => stillPublished[index]);

  checks.push({
    id: 'admin-account',
    title: text('Contraseña de administración propia', 'Own admin password'),
    detail:
      adminUsers.length === 0
        ? text(
            'No hay ninguna cuenta de administración activa. Nadie puede entrar al panel.',
            'There is no active administrator account. Nobody can access the dashboard.',
          )
        : exposedAccounts.length > 0
          ? text(
              `${exposedAccounts.map((u) => u.email).join(', ')} sigue usando la contraseña de ejemplo del seed, que está publicada en el README y en docs/despliegue.md: cualquiera que vea el repositorio puede entrar al panel.`,
              `${exposedAccounts.map((u) => u.email).join(', ')} still uses the seed example password, which is published in the README and docs/despliegue.md. Anyone with access to the repository could enter the dashboard.`,
            )
          : text(
              'Ninguna cuenta activa usa la contraseña de ejemplo.',
              'No active account uses the example password.',
            ),
    severity: 'blocker',
    done: adminUsers.length > 0 && exposedAccounts.length === 0,
    href: '/admin/cuenta',
    hrefLabel: text('Cambiar contraseña', 'Change password'),
  });

  // ---- Contacto -----------------------------------------------------------

  const hasWhatsapp = !isPlaceholder(footer.whatsapp);
  checks.push({
    id: 'whatsapp',
    title: text('Número de WhatsApp', 'WhatsApp number'),
    detail: hasWhatsapp
      ? text(`Publicado: ${footer.whatsapp}`, `Published: ${footer.whatsapp}`)
      : text(
          'Sin número, el footer no muestra la columna de contacto y quien reserva no tiene forma de escribirte. También es el canal que la política de privacidad ofrece para ejercer derechos sobre los datos.',
          'Without a number, the footer cannot show a contact column and visitors have no way to message you. It is also the channel the privacy policy offers for exercising data rights.',
        ),
    severity: 'blocker',
    done: hasWhatsapp,
    href: '/admin/contenido',
    hrefLabel: text('Cargar en Contenido', 'Add in Content'),
  });

  const hasAddress = !isPlaceholder(footer.address);
  checks.push({
    id: 'address',
    title: text('Dirección del salón', 'Salon address'),
    detail: hasAddress
      ? text(`Publicada: ${footer.address}`, `Published: ${footer.address}`)
      : text(
          'Sin dirección no aparece en el footer ni en los datos estructurados que lee Google, así que el sitio no puede salir en una búsqueda de "estética cerca mío".',
          'Without an address, it does not appear in the footer or the structured data Google reads, so the site cannot appear in a "beauty salon near me" search.',
        ),
    severity: 'blocker',
    done: hasAddress,
    href: '/admin/contenido',
    hrefLabel: text('Cargar en Contenido', 'Add in Content'),
  });

  const hasHours = !isPlaceholder(footer.hours);
  checks.push({
    id: 'hours-text',
    title: text('Horarios de atención en el footer', 'Opening hours in the footer'),
    detail: hasHours
      ? text(`Publicados: ${footer.hours}`, `Published: ${footer.hours}`)
      : text(
          'La agenda de reservas sí conoce los horarios, pero el footer no los muestra: quien entra a mirar sin reservar no sabe cuándo estás abierto.',
          'The booking calendar knows the hours, but the footer does not show them. A visitor who only browses cannot tell when you are open.',
        ),
    severity: 'warning',
    done: hasHours,
    href: '/admin/contenido',
    hrefLabel: text('Cargar en Contenido', 'Add in Content'),
  });

  const hasInstagram = !isPlaceholder(footer.instagram);
  checks.push({
    id: 'instagram',
    title: text('Usuario de Instagram', 'Instagram account'),
    detail: hasInstagram
      ? text(`Publicado: ${footer.instagram}`, `Published: ${footer.instagram}`)
      : text(
          'Opcional, pero para una estética suele ser el canal donde la clienta mira antes de reservar.',
          'Optional, but for a beauty salon it is often the channel clients check before booking.',
        ),
    severity: 'warning',
    done: hasInstagram,
    href: '/admin/contenido',
    hrefLabel: text('Cargar en Contenido', 'Add in Content'),
  });

  // ---- Equipo -------------------------------------------------------------

  const placeholderNames = professionals.filter((p) => p.name.includes('['));
  checks.push({
    id: 'professional-names',
    title: text('Nombres reales de las profesionales', 'Real professional names'),
    detail:
      placeholderNames.length > 0
        ? text(
            `Todavía con nombre de ejemplo: ${placeholderNames.map((p) => p.name).join(', ')}.`,
            `Still using an example name: ${placeholderNames.map((p) => p.name).join(', ')}.`,
          )
        : text('Todas tienen nombre real.', 'Every professional has a real name.'),
    severity: 'blocker',
    done: placeholderNames.length === 0,
    href: '/admin/profesionales',
    hrefLabel: text('Ir a Profesionales', 'Go to Professionals'),
  });

  const seedBios = professionals.filter((p) => p.bio && SEED_BIOS.has(p.bio.trim()));
  checks.push({
    id: 'professional-bios',
    title: text('Descripciones escritas por ustedes', 'Owner-written descriptions'),
    detail:
      seedBios.length > 0
        ? text(
            `${seedBios.map((p) => p.name).join(', ')} ${seedBios.length === 1 ? 'tiene' : 'tienen'} todavía el texto de ejemplo que trajo el sistema. Publicado bajo el nombre de una persona real, es una afirmación sobre su trabajo que nadie del salón escribió.`,
            `${seedBios.map((p) => p.name).join(', ')} ${seedBios.length === 1 ? 'still has' : 'still have'} the example text supplied by the system. Published under a real person's name, it makes a claim about their work that nobody at the salon wrote.`,
          )
        : text(
            'Ninguna descripción quedó con el texto de ejemplo.',
            'No description is left with the example text.',
          ),
    severity: 'blocker',
    done: seedBios.length === 0,
    href: '/admin/profesionales',
    hrefLabel: text('Ir a Profesionales', 'Go to Professionals'),
  });

  const noPhoto = professionals.filter((p) => p.visibleOnLanding && !p.image);
  checks.push({
    id: 'professional-photos',
    title: text('Fotos del equipo', 'Team photos'),
    detail:
      noPhoto.length > 0
        ? text(
            `Sin foto: ${noPhoto.map((p) => p.name).join(', ')}. La sección se ve bien igual, pero en una estética la cara de quien te atiende es parte de la decisión.`,
            `No photo: ${noPhoto.map((p) => p.name).join(', ')}. The section still looks good, but in a beauty salon the face of the person serving you helps clients decide.`,
          )
        : text(
            'Todas las profesionales visibles tienen foto.',
            'Every visible professional has a photo.',
          ),
    severity: 'warning',
    done: noPhoto.length === 0,
    href: '/admin/profesionales',
    hrefLabel: text('Ir a Profesionales', 'Go to Professionals'),
  });

  // ---- Servicios ----------------------------------------------------------

  const unstaffed = services.filter((s) => s.professionals.length === 0);
  checks.push({
    id: 'unstaffed-services',
    title: text('Servicios con profesional asignada', 'Services with an assigned professional'),
    detail:
      unstaffed.length > 0
        ? unstaffed.length === 1
          ? text(
              `${unstaffed[0].name} está activo sin nadie que pueda realizarlo, así que no se publica en la web ni se puede reservar.`,
              `${unstaffed[0].name} is active with nobody assigned to perform it, so it is not published on the site or bookable.`,
            )
          : text(
              `${unstaffed.map((s) => s.name).join(', ')} están activos sin nadie que pueda realizarlos, así que no se publican en la web ni se pueden reservar.`,
              `${unstaffed.map((s) => s.name).join(', ')} are active with nobody assigned to perform them, so they are not published on the site or bookable.`,
            )
        : text(
            'Todos los servicios activos tienen al menos una profesional.',
            'Every active service has at least one assigned professional.',
          ),
    severity: 'warning',
    done: unstaffed.length === 0,
    href: '/admin/servicios',
    hrefLabel: text('Ir a Servicios', 'Go to Services'),
  });

  const seedCopy = services.filter(
    (s) =>
      SEED_SERVICE_COPY_SET.has(s.shortDescription.trim()) ||
      SEED_SERVICE_COPY_SET.has(s.fullDescription.trim()) ||
      s.shortDescription.includes('[Completar') ||
      s.fullDescription.includes('[Completar'),
  );
  checks.push({
    id: 'service-copy',
    title: text('Textos de servicios propios', 'Owner-written service copy'),
    detail:
      seedCopy.length > 0
        ? text(
            `${seedCopy.map((s) => s.name).join(', ')} conserva texto de relleno del sistema. Se publica tal cual en la web.`,
            `${seedCopy.map((s) => s.name).join(', ')} still uses system placeholder copy. It is published on the website as written.`,
          )
        : text(
            'Ningún servicio activo quedó con texto de relleno.',
            'No active service is left with placeholder copy.',
          ),
    severity: 'blocker',
    done: seedCopy.length === 0,
    href: '/admin/servicios',
    hrefLabel: text('Ir a Servicios', 'Go to Services'),
  });

  const noImage = services.filter((s) => !s.image);
  checks.push({
    id: 'service-photos',
    title: text('Fotos de los servicios', 'Service photos'),
    detail:
      noImage.length > 0
        ? text(
            `Sin foto: ${noImage.map((s) => s.name).join(', ')}. La tarjeta cae a una versión sin imagen — se ve prolija, pero pierde fuerza.`,
            `No photo: ${noImage.map((s) => s.name).join(', ')}. The card falls back to an image-free version: it is tidy, but less compelling.`,
          )
        : text('Todos los servicios activos tienen foto.', 'Every active service has a photo.'),
    severity: 'warning',
    done: noImage.length === 0,
    href: '/admin/servicios',
    hrefLabel: text('Ir a Servicios', 'Go to Services'),
  });

  // ---- Agenda -------------------------------------------------------------

  checks.push({
    id: 'business-hours',
    title: text('Horario general cargado', 'General opening hours configured'),
    detail:
      businessHoursCount > 0
        ? text(
            `${businessHoursCount} ${businessHoursCount === 1 ? 'día abierto' : 'días abiertos'} configurados.`,
            `${businessHoursCount} ${businessHoursCount === 1 ? 'open day' : 'open days'} configured.`,
          )
        : text(
            'Sin horario general no hay ni un turno reservable en todo el calendario.',
            'Without general opening hours, no appointment is bookable anywhere in the calendar.',
          ),
    severity: 'blocker',
    done: businessHoursCount > 0,
    href: '/admin/horarios',
    hrefLabel: text('Ir a Horarios', 'Go to Schedule'),
  });

  // ---- Infraestructura ----------------------------------------------------

  const transport = transportStatus();

  // Tener las variables cargadas no es lo mismo que estar entregando. El
  // caso típico es la API key correcta con el dominio del remitente sin
  // verificar: Resend acepta la request y rechaza el envío, la fila queda en
  // `failed` con el motivo exacto en `lastError`, y esta pantalla decía
  // "listo". El motivo se escribía desde el primer día y no lo leía nadie.
  //
  // Sólo cuentan los fallos POSTERIORES al último envío exitoso: si el
  // problema ya se arregló, un error viejo no puede seguir marcando rojo
  // para siempre.
  const lastSent = await db.notification.findFirst({
    where: { channel: 'staff', status: 'sent' },
    orderBy: { sentAt: 'desc' },
    select: { sentAt: true },
  });
  const lastFailure = transport.configured
    ? await db.notification.findFirst({
        where: {
          channel: 'staff',
          status: 'failed',
          ...(lastSent?.sentAt ? { attemptedAt: { gt: lastSent.sentAt } } : {}),
        },
        orderBy: { attemptedAt: 'desc' },
        select: { attemptedAt: true, lastError: true },
      })
    : null;

  const deliveryWorks = transport.configured && Boolean(transport.staffInbox) && !lastFailure;
  checks.push({
    id: 'notifications',
    title: text('Aviso automático de reservas nuevas', 'Automatic new-booking notification'),
    detail: !transport.configured
      ? text(
          `Sin configurar (falta ${transport.missing.join(', ')}). Las reservas nuevas solo aparecen en el Dashboard: si nadie abre el panel, nadie se entera. Se puede lanzar así, pero conviene poner los servicios en confirmación manual para no prometerle a la clienta un turno confirmado que nadie vio.`,
          `Not configured (missing ${transport.missing.join(', ')}). New bookings only appear in the Dashboard: if no one opens it, nobody sees them. You can launch this way, but manual confirmation is safer so clients are not promised a confirmed appointment nobody saw.`,
        )
      : !transport.staffInbox
        ? text(
            'Hay proveedor de envío configurado, pero falta NOTIFY_EMAIL_TO: no hay a qué casilla mandar el aviso de reserva nueva.',
            'A delivery provider is configured, but NOTIFY_EMAIL_TO is missing: there is no inbox for new-booking notifications.',
          )
        : lastFailure
          ? text(
              `El proveedor está configurado, pero el último envío falló${formatFailureDate(lastFailure.attemptedAt, locale)}: ${describeNotificationError(lastFailure.lastError, locale)} Corregilo y usá "Reintentar envío" en el Dashboard para vaciar la cola pendiente.`,
              `The provider is configured, but the latest delivery failed${formatFailureDate(lastFailure.attemptedAt, locale)}: ${describeNotificationError(lastFailure.lastError, locale)} Fix it and use “Retry delivery” in the Dashboard to clear the pending queue.`,
            )
          : text(
              `Los avisos salen por mail desde ${transport.from} hacia ${transport.staffInbox}.`,
              `Notifications are delivered by email from ${transport.from} to ${transport.staffInbox}.`,
            ),
    severity: 'warning',
    done: deliveryWorks,
    href: lastFailure ? '/admin' : undefined,
    hrefLabel: lastFailure ? text('Ir al Dashboard', 'Go to Dashboard') : undefined,
  });

  const blobConfigured = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
  checks.push({
    id: 'image-storage',
    title: text('Almacenamiento de imágenes del admin', 'Admin image storage'),
    detail: blobConfigured
      ? text(
          'Vercel Blob está configurado para guardar de forma persistente las imágenes nuevas y sus reemplazos.',
          'Vercel Blob is configured to persist new images and their replacements.',
        )
      : text(
          'Falta BLOB_READ_WRITE_TOKEN. Las imágenes ya publicadas siguen visibles, pero cualquier subida o reemplazo desde el admin va a fallar.',
          'BLOB_READ_WRITE_TOKEN is missing. Published images remain visible, but uploads or replacements from the admin dashboard will fail.',
        ),
    severity: 'warning',
    done: blobConfigured,
  });

  const siteUrlIsLocal = /localhost|127\.0\.0\.1/.test(siteUrl);
  checks.push({
    id: 'site-url',
    title: text('Dominio real configurado', 'Real domain configured'),
    detail: siteUrlIsLocal
      ? text(
          `NEXT_PUBLIC_SITE_URL apunta a ${siteUrl}. Se inlinea en el build, así que el canonical, el og:url y el sitemap salen apuntando ahí y no se corrige sin volver a buildear.`,
          `NEXT_PUBLIC_SITE_URL points to ${siteUrl}. It is inlined at build time, so canonical URLs, og:url and the sitemap point there until the app is built again.`,
        )
      : text(`Publicando como ${siteUrl}.`, `Publishing as ${siteUrl}.`),
    severity: 'blocker',
    done: !siteUrlIsLocal,
  });

  checks.push({
    id: 'google-search-console',
    title: 'Google Search Console',
    detail: googleSiteVerification
      ? text(
          'La etiqueta de verificación de Google está configurada en el encabezado del sitio.',
          'The Google verification tag is configured in the site header.',
        )
      : siteUrlIsLocal
        ? text(
            'Preparado. Cuando conectes el dominio real, agregá el token de Google como GOOGLE_SITE_VERIFICATION y volvé a desplegar.',
            'Prepared. Once you connect the real domain, add the Google token as GOOGLE_SITE_VERIFICATION and deploy again.',
          )
        : text(
            'El dominio ya está configurado, pero falta GOOGLE_SITE_VERIFICATION para verificar la propiedad por etiqueta HTML en Search Console.',
            'The domain is already configured, but GOOGLE_SITE_VERIFICATION is missing to verify the property with an HTML tag in Search Console.',
          ),
    severity: 'warning',
    done: Boolean(googleSiteVerification),
  });

  return checks;
}

export function summarizeReadiness(checks: ReadinessCheck[]) {
  const pending = checks.filter((c) => !c.done);
  return {
    total: checks.length,
    done: checks.length - pending.length,
    blockers: pending.filter((c) => c.severity === 'blocker').length,
    warnings: pending.filter((c) => c.severity === 'warning').length,
  };
}

/** Fecha del intento fallido, en la zona del negocio y sólo si la hay. */
function formatFailureDate(attemptedAt: Date | null, locale: Locale): string {
  if (!attemptedAt) return '';
  return ` (${attemptedAt.toLocaleString(locale === 'en' ? 'en-US' : 'es-AR', {
    timeZone: BUSINESS_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })})`;
}

/**
 * `lastError` guarda hasta 1000 caracteres del error crudo del proveedor.
 * Sirve para diagnosticar, pero pegado tal cual en una tarjeta la vuelve
 * ilegible — y las dos causas que explican casi todos los casos merecen
 * decirse en castellano antes del volcado.
 */
function describeNotificationError(lastError: string | null, locale: Locale): string {
  if (!lastError) {
    return locale === 'en'
      ? 'The provider did not return a reason.'
      : 'El proveedor no devolvió un motivo.';
  }
  const raw = lastError.replace(/\s+/g, ' ').trim();
  const hint = /domain|from.?address|not verified|verify/i.test(raw)
    ? locale === 'en'
      ? 'The sender domain (NOTIFY_EMAIL_FROM) does not appear to be verified in Resend. '
      : 'Parece que el dominio del remitente (NOTIFY_EMAIL_FROM) no está verificado en Resend. '
    : /api.?key|unauthorized|401|403/i.test(raw)
      ? locale === 'en'
        ? 'The RESEND_API_KEY does not appear to be valid or may have been revoked. '
        : 'Parece que la RESEND_API_KEY no es válida o fue revocada. '
      : '';
  return `${hint}${raw.length > 220 ? `${raw.slice(0, 220)}…` : raw}`;
}
