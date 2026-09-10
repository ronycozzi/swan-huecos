import type { Metadata } from 'next';
import Link from 'next/link';

import { Container } from '@/components/ui/container';
import { siteContent } from '@/lib/data/site-content';
import { Footer } from '@/components/sections/footer';
import { getSiteContent, publicFooter } from '@/lib/queries/site-content';
import { isPlaceholder } from '@/lib/is-placeholder';
import { buildWhatsAppLink } from '@/lib/whatsapp';
import { buildInstagramUrl } from '@/lib/instagram';
import { AnalyticsConsentSettings } from '@/components/analytics/analytics-consent';
import { gaMeasurementId } from '@/lib/analytics/config';

// Un texto legal versionado a mano que cambia una vez por año, y que pagaba
// dos consultas de SiteContent por visita (la suya y la de generateMetadata
// del layout). Se revalida a diario y con eso alcanza; el contacto que muestra
// se edita desde /admin, y esas acciones llaman revalidatePath('/') — así que
// para verlo actualizado acá conviene el día, no la hora.
export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Política de privacidad',
  description:
    `Qué datos personales pedimos al reservar un turno en ${siteContent.brand.name}, para qué los usamos, cuánto los guardamos y cómo pedir acceso, corrección o borrado.`,
  alternates: {
    canonical: '/privacidad',
    languages: { 'es-AR': '/privacidad', en: '/en/privacidad' },
  },
  openGraph: {
    title: `Política de privacidad · ${siteContent.brand.name}`,
    description:
      `Cómo ${siteContent.brand.name} trata los datos que pedimos al reservar un turno.`,
    url: '/privacidad',
    type: 'website',
    locale: 'es_AR',
    // `openGraph` a nivel página reemplaza el objeto del layout entero, así
    // que sin repetir la imagen la página se compartía sin tarjeta.
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary',
    title: `Política de privacidad · ${siteContent.brand.name}`,
    description:
      `Cómo ${siteContent.brand.name} trata los datos que pedimos al reservar un turno.`,
  },
  // This is an essential user-facing document, but not a page intended to
  // compete with the commercial landing in search. Keep it crawlable so
  // search engines can read the directive; exclude it from the index.
  robots: { index: false, follow: true },
};

/**
 * Bump this whenever the text below changes materially — a privacy policy
 * with no version date can't be reasoned about by anyone who read an
 * earlier one.
 */
const LAST_UPDATED = '11 de agosto de 2026';

/**
 * The booking form's consent checkbox has always said "según la política de
 * privacidad" and there was no such page — no route, no link, no file. With
 * a form that collects a name, a phone number and a free-text "observaciones"
 * field where clients routinely write health information (allergies,
 * pregnancy, treatments, medication), that is not a missing footer link;
 * it's consent obtained by referring to a document that does not exist.
 *
 * Everything below is derived from what the code actually does — the
 * columns in prisma/schema.prisma, the queries in lib/queries, and a
 * verified absence of analytics, tracking pixels and client-side storage —
 * rather than from a template. Nothing here is a legal opinion: it
 * describes the system truthfully so a lawyer reviewing it has something
 * accurate to work from.
 */
export default async function PrivacidadPage() {
  const content = await getSiteContent();
  const { brand } = content;
  // Same reason as the landing: this page hands `footer` to the Footer
  // client component, so anything unfilled would ride along in the payload.
  const footer = publicFooter(content.footer);

  const whatsapp = isPlaceholder(footer.whatsapp) ? null : footer.whatsapp;
  const instagramUrl = isPlaceholder(footer.instagram)
    ? null
    : buildInstagramUrl(String(footer.instagram ?? ''));
  const address = isPlaceholder(footer.address) ? null : footer.address;
  const hasAnyChannel = Boolean(whatsapp || instagramUrl);

  return (
    <>
      <header className="border-b border-border bg-bg-primary">
        <Container className="flex h-20 items-center">
          <Link
            href="/"
            className="font-display text-xl font-medium text-text-primary transition-colors hover:text-champagne-dark focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-dark"
          >
            {brand.name}
          </Link>
        </Container>
      </header>

      <main id="main-content" className="bg-bg-primary py-16 sm:py-24">
        <Container>
          <div className="max-w-[68ch]">
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-champagne-dark">
              Legal
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.25rem,6vw,3.5rem)] font-medium leading-[1.05] tracking-[-0.01em] text-text-primary">
              Política de privacidad
            </h1>
            <p className="mt-4 font-mono text-xs uppercase tracking-[0.12em] text-text-secondary">
              Última actualización: {LAST_UPDATED}
            </p>

            <div className="mt-12 flex flex-col gap-10">
              <Section title="Qué datos pedimos">
                <P>
                  Para reservar un turno pedimos <Strong>nombre</Strong>,{' '}
                  <Strong>apellido</Strong> y <Strong>teléfono</Strong>. El{' '}
                  <Strong>email</Strong> es opcional. El campo{' '}
                  <Strong>observaciones</Strong> es libre y opcional: lo completás vos con lo que
                  quieras contarnos antes del turno.
                </P>
                <Callout>
                  Si en observaciones escribís algo sobre tu salud —alergias, embarazo,
                  medicación, tratamientos en curso— tené en cuenta que la ley argentina considera
                  esos <em>datos sensibles</em>. Escribilo solo si te parece necesario para que te
                  atendamos bien, y lo mínimo que haga falta. No lo compartimos con nadie fuera del
                  equipo que te atiende.
                </Callout>
                <P>
                  Junto con eso queda registrado el turno en sí: servicio, profesional, fecha,
                  hora, el código de reserva, y su estado. Los estados posibles son{' '}
                  <Strong>pendiente</Strong>, <Strong>confirmado</Strong>,{' '}
                  <Strong>cancelado</Strong> (por vos o por el salón), <Strong>completado</Strong>,{' '}
                  <Strong>no asististe</Strong> y <Strong>vencido</Strong>. Y la fecha y hora en
                  que aceptaste esta política.
                </P>
              </Section>

              <Section title="Para qué los usamos">
                <List
                  items={[
                    'Agendar el turno y organizar la agenda de las profesionales.',
                    'Contactarte por ese turno: confirmarlo, avisarte un cambio o una cancelación.',
                    'Mantener tu historial de turnos con nosotras, identificado por tu teléfono.',
                  ]}
                />
                <P>
                  No los usamos para publicidad, no armamos perfiles y no tomamos decisiones
                  automatizadas sobre vos.
                </P>
              </Section>

              <Section title="Con quién los compartimos">
                <P>
                  No vendemos, alquilamos ni cedemos datos personales, y no los compartimos con
                  nadie que no necesite procesarlos para que el turno funcione. Quienes sí los
                  procesan, por necesidad técnica y siempre por cuenta nuestra: el proveedor de
                  infraestructura donde corre el sitio y su base de datos, y —cuando el envío de
                  avisos está activado— el proveedor de correo que entrega la notificación de tu
                  turno.
                </P>
                <P>
                  Ese aviso incluye tu nombre, tu teléfono, el servicio, la fecha, la profesional
                  asignada y el código de reserva, porque es lo que el salón necesita leer para
                  atenderte. Ninguno de estos proveedores puede usar esos datos para otra cosa.
                </P>
              </Section>

              <Section title="Cookies y seguimiento">
                {gaMeasurementId ? (
                  <>
                    <P>
                      Si lo aceptás, usamos <Strong>Google Analytics 4</Strong> para medir visitas,
                      páginas vistas, interacciones generales y reservas completadas. Esto nos
                      ayuda a entender qué partes del sitio funcionan y a mejorarlas. No enviamos
                      a Google tu nombre, teléfono, email, observaciones, código de reserva, fecha
                      ni hora del turno.
                    </P>
                    <P>
                      La analítica está desactivada por defecto y Google Analytics no se carga
                      hasta que elegís “Aceptar analítica”. Guardamos esa elección en el
                      almacenamiento local de tu navegador. No usamos analítica publicitaria y las
                      señales de publicidad permanecen desactivadas.
                    </P>
                    <P>
                      Podés aceptar, rechazar o retirar tu permiso en cualquier momento desde estas
                      preferencias. Al retirarlo reiniciamos esta página sin cargar Analytics y
                      detenemos las mediciones futuras; también podés borrar las cookies ya creadas
                      desde la configuración de tu navegador.
                    </P>
                    <AnalyticsConsentSettings />
                  </>
                ) : (
                  <P>
                    Este sitio <Strong>no usa cookies de análisis, publicidad ni redes sociales</Strong>,
                    y no tiene píxeles de seguimiento ni scripts de terceros. Tampoco guarda nada en
                    el navegador de quien navega la web pública. La única cookie que existe es la de
                    sesión del panel administrativo, que solo reciben las personas del salón cuando
                    inician sesión.
                  </P>
                )}
              </Section>

              <Section title="Cuánto tiempo los guardamos">
                <P>
                  Mientras dure la relación con vos como clienta o cliente, y después el tiempo que
                  haga falta para cumplir obligaciones contables o legales. Si nos pedís que los
                  borremos, los borramos, salvo lo que estemos obligados a conservar.
                </P>
              </Section>

              <Section title="Tus derechos">
                <P>
                  Podés pedirnos, en cualquier momento y sin costo, acceder a los datos que tenemos
                  sobre vos, corregirlos si están mal, actualizarlos o pedir que los borremos.
                  También podés retirar el consentimiento que diste al reservar: eso no invalida el
                  uso que hicimos hasta ese momento.
                </P>
                {hasAnyChannel ? (
                  <P>
                    Escribinos por{' '}
                    {whatsapp ? (
                      <A href={buildWhatsAppLink(whatsapp, `¡Hola ${brand.name}! Quiero consultar sobre mis datos personales.`)}>
                        WhatsApp
                      </A>
                    ) : null}
                    {whatsapp && instagramUrl ? ' o ' : null}
                    {instagramUrl ? <A href={instagramUrl}>Instagram</A> : null} y lo resolvemos.
                  </P>
                ) : (
                  <P>
                    Podés ejercerlos por los canales de contacto publicados en el sitio, o
                    personalmente en el salón.
                  </P>
                )}
                <P>
                  La <Strong>Agencia de Acceso a la Información Pública</Strong>, autoridad de
                  aplicación de la Ley 25.326 de Protección de los Datos Personales, atiende las
                  denuncias de quien considere que sus derechos fueron vulnerados.
                </P>
              </Section>

              <Section title="Quiénes somos">
                <P>
                  Responsable del tratamiento: <Strong>{brand.name}</Strong>
                  {address ? (
                    <>
                      , {address}
                    </>
                  ) : null}
                  .
                </P>
                {hasAnyChannel ? (
                  <P>
                    Contacto:{' '}
                    {whatsapp ? (
                      <A href={buildWhatsAppLink(whatsapp, `¡Hola ${brand.name}!`)}>{whatsapp}</A>
                    ) : null}
                    {whatsapp && instagramUrl ? ' · ' : null}
                    {instagramUrl ? <A href={instagramUrl}>{footer.instagram}</A> : null}
                  </P>
                ) : null}
              </Section>

              <Section title="Cambios">
                <P>
                  Si cambiamos esta política, actualizamos la fecha del encabezado. Los cambios
                  rigen desde su publicación.
                </P>
              </Section>
            </div>

            <div className="mt-14 border-t border-border pt-8">
              <Link
                href="/#reservas"
                className="font-body text-sm text-champagne-dark underline underline-offset-4 transition-colors hover:text-text-primary"
              >
                Volver a reservar un turno
              </Link>
            </div>
          </div>
        </Container>
      </main>

      <Footer footer={footer} locale="es" languageDestination="/en/privacidad" />
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl font-medium leading-tight text-text-primary">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The reading measure lives HERE, not on the wrapper. `ch` resolves against
 * the element's own font-size, and the wrapper's `68ch` was computed at the
 * inherited 16px while this text renders at 15px — so "68 characters" came
 * out as 93 on average and 109 at worst, well past the 45–75 that stays
 * comfortable to read. On the paragraph itself the unit means what it says.
 */
function P({ children }: { children: React.ReactNode }) {
  return (
    <p className="max-w-[68ch] text-[0.9375rem] leading-relaxed text-text-secondary">{children}</p>
  );
}

function Strong({ children }: { children: React.ReactNode }) {
  return <strong className="font-medium text-text-primary">{children}</strong>;
}

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-champagne-dark underline underline-offset-4 transition-colors hover:text-text-primary"
    >
      {children}
    </a>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li
          key={item}
          className="flex max-w-[68ch] gap-3 text-[0.9375rem] leading-relaxed text-text-secondary"
        >
          <span aria-hidden className="mt-3 h-px w-4 shrink-0 bg-champagne-dark" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <p className="max-w-[68ch] border-l-2 border-wine bg-wine-soft px-5 py-4 text-[0.9375rem] leading-relaxed text-text-primary">
      {children}
    </p>
  );
}
