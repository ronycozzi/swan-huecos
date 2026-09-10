import type { Metadata } from 'next';
import Link from 'next/link';

import { AnalyticsConsentSettings } from '@/components/analytics/analytics-consent';
import { Footer } from '@/components/sections/footer';
import { Container } from '@/components/ui/container';
import { gaMeasurementId } from '@/lib/analytics/config';
import { siteContent } from '@/lib/data/site-content';
import { buildInstagramUrl } from '@/lib/instagram';
import { isPlaceholder } from '@/lib/is-placeholder';
import { localizePublicContent } from '@/lib/public-i18n';
import { getSiteContent, publicFooter } from '@/lib/queries/site-content';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Privacy policy',
  description:
    `The personal information we request when you book with ${siteContent.brand.name}, how we use it, how long we keep it and how to request access, correction or deletion.`,
  alternates: {
    canonical: '/en/privacidad',
    languages: { 'es-AR': '/privacidad', en: '/en/privacidad' },
  },
  openGraph: {
    title: `Privacy policy · ${siteContent.brand.name}`,
    description: `How ${siteContent.brand.name} handles the information requested when you book.`,
    url: '/en/privacidad',
    type: 'website',
    locale: 'en_US',
    // `openGraph` a nivel página reemplaza el objeto del layout entero, así
    // que sin repetir la imagen la página se compartía sin tarjeta.
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
    alternateLocale: ['es_AR'],
  },
  twitter: {
    card: 'summary',
    title: `Privacy policy · ${siteContent.brand.name}`,
    description: `How ${siteContent.brand.name} handles the information requested when you book.`,
  },
  robots: { index: false, follow: true },
};

const LAST_UPDATED = 'August 11, 2026';

export default async function EnglishPrivacyPage() {
  const rawContent = await getSiteContent();
  const content = localizePublicContent(rawContent, 'en');
  const { brand } = content;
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
            href="/en"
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
              Privacy policy
            </h1>
            <p className="mt-4 font-mono text-xs uppercase tracking-[0.12em] text-text-secondary">
              Last updated: {LAST_UPDATED}
            </p>

            <div className="mt-12 flex flex-col gap-10">
              <Section title="What information we request">
                <P>
                  To book an appointment, we request your <Strong>first name</Strong>,{' '}
                  <Strong>last name</Strong> and <Strong>phone number</Strong>. Your{' '}
                  <Strong>email address</Strong> is optional. The <Strong>notes</Strong> field is
                  free and optional: use it to tell us anything you would like us to know before
                  your appointment.
                </P>
                <Callout>
                  If you write something about your health in notes—such as allergies, pregnancy,
                  medication or ongoing treatment—please note that Argentine law considers this{' '}
                  <em>sensitive information</em>. Only share it if it is necessary for us to care
                  for you properly, and share no more than needed. We do not share it with anyone
                  outside the team attending you.
                </Callout>
                <P>
                  We also record the appointment itself: service, professional, date, time,
                  booking code and status. Possible statuses are <Strong>pending</Strong>,{' '}
                  <Strong>confirmed</Strong>, <Strong>cancelled</Strong> (by you or the studio),{' '}
                  <Strong>completed</Strong>, <Strong>no-show</Strong> and <Strong>expired</Strong>.
                  We also record the date and time you accepted this policy.
                </P>
              </Section>

              <Section title="How we use it">
                <List
                  items={[
                    'Schedule your appointment and organise our professionals’ calendars.',
                    'Contact you about that appointment: to confirm it, let you know about a change or cancellation.',
                    'Keep your appointment history with us, identified by your phone number.',
                  ]}
                />
                <P>
                  We do not use this information for advertising, create profiles, or make automated
                  decisions about you.
                </P>
              </Section>

              <Section title="Who we share it with">
                <P>
                  We do not sell, rent or transfer personal information, and do not share it with
                  anyone who does not need to process it for the appointment to work. The providers
                  that do process it, out of technical necessity and always on our behalf, are the
                  infrastructure provider that hosts the site and its database and—when appointment
                  notifications are enabled—the email provider that delivers those messages.
                </P>
                <P>
                  That notification includes your name, phone number, service, date, assigned
                  professional and booking code, because that is what the studio needs to read in
                  order to serve you. None of these providers may use this information for another
                  purpose.
                </P>
              </Section>

              <Section title="Cookies and tracking">
                {gaMeasurementId ? (
                  <>
                    <P>
                      If you accept it, we use <Strong>Google Analytics 4</Strong> to measure
                      visits, page views, general interactions and completed bookings. This helps us
                      understand which parts of the site work and improve them. We do not send your
                      name, phone number, email, notes, booking code, appointment date or time to
                      Google.
                    </P>
                    <P>
                      Analytics is off by default and Google Analytics does not load until you
                      choose “Accept analytics”. We save that choice in your browser’s local storage.
                      We do not use advertising analytics, and advertising signals remain disabled.
                    </P>
                    <P>
                      You can accept, refuse or withdraw your permission at any time in these
                      settings. If you withdraw it, we restart this page without loading Analytics
                      and stop future measurements; you can also remove cookies already created in
                      your browser settings.
                    </P>
                    <AnalyticsConsentSettings locale="en" />
                  </>
                ) : (
                  <P>
                    This site <Strong>does not use analytics, advertising or social-media cookies</Strong>,
                    and it has no tracking pixels or third-party scripts. It also does not save
                    anything in the browser of someone using the public website. The only cookie is
                    the administrative-panel session cookie, received only by studio staff when they
                    sign in.
                  </P>
                )}
              </Section>

              <Section title="How long we keep it">
                <P>
                  We keep it while you are a client and then for as long as needed to meet accounting
                  or legal obligations. If you ask us to erase it, we do so except for information
                  we are legally required to retain.
                </P>
              </Section>

              <Section title="Your rights">
                <P>
                  At any time and at no cost, you can ask to access the information we hold about
                  you, correct it if it is wrong, update it or ask us to erase it. You can also
                  withdraw the consent you gave when booking; that does not invalidate the use made
                  before that time.
                </P>
                {hasAnyChannel ? (
                  <P>
                    Contact us by{' '}
                    {whatsapp ? (
                      <A
                        href={buildWhatsAppLink(
                          whatsapp,
                          `Hello ${brand.name}! I would like to ask about my personal information.`,
                        )}
                      >
                        WhatsApp
                      </A>
                    ) : null}
                    {whatsapp && instagramUrl ? ' or ' : null}
                    {instagramUrl ? <A href={instagramUrl}>Instagram</A> : null} and we will help.
                  </P>
                ) : (
                  <P>
                    You can exercise these rights through the contact channels published on the
                    website or in person at the studio.
                  </P>
                )}
                <P>
                  Argentina’s <Strong>Agency for Access to Public Information</Strong>, the authority
                  responsible for enforcing Personal Data Protection Act No. 25,326, receives
                  complaints from anyone who considers their rights to have been infringed.
                </P>
              </Section>

              <Section title="Who we are">
                <P>
                  Data controller: <Strong>{brand.name}</Strong>
                  {address ? (
                    <>
                      , {address}
                    </>
                  ) : null}
                  .
                </P>
                {hasAnyChannel ? (
                  <P>
                    Contact:{' '}
                    {whatsapp ? <A href={buildWhatsAppLink(whatsapp, `Hello ${brand.name}!`)}>{whatsapp}</A> : null}
                    {whatsapp && instagramUrl ? ' · ' : null}
                    {instagramUrl ? <A href={instagramUrl}>{footer.instagram}</A> : null}
                  </P>
                ) : null}
              </Section>

              <Section title="Changes">
                <P>
                  If we change this policy, we update the date in its header. Changes apply from
                  publication.
                </P>
              </Section>
            </div>

            <div className="mt-14 border-t border-border pt-8">
              <Link
                href="/en#reservas"
                className="font-body text-sm text-champagne-dark underline underline-offset-4 transition-colors hover:text-text-primary"
              >
                Back to booking an appointment
              </Link>
            </div>
          </div>
        </Container>
      </main>

      <Footer footer={footer} locale="en" languageDestination="/privacidad" />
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
