'use client';

import { useRef } from 'react';

import { Container } from '@/components/ui/container';
import { Reveal } from '@/components/ui/reveal';
import { ParallaxLayer } from '@/components/motion/parallax-layer';
import { AnimatedLine } from '@/components/motion/animated-line';
import { staggerChildren, fadeUp, scaleBlurIn } from '@/lib/motion/variants';
import { siteContent } from '@/lib/data/site-content';
import { isPlaceholder } from '@/lib/is-placeholder';
import { buildWhatsAppLink } from '@/lib/whatsapp';
import { buildInstagramUrl } from '@/lib/instagram';
import { businessDateParts } from '@/lib/business-time';
import { LanguageSwitcher } from '@/components/i18n/language-switcher';
import { publicNavigation, publicPath, type PublicLocale } from '@/lib/public-i18n';

export function Footer({
  footer,
  locale,
  languageDestination,
}: {
  footer: (typeof siteContent)['footer'];
  locale: PublicLocale;
  /** Localized equivalent for utility pages; landing pages use the root by default. */
  languageDestination?: string;
}) {
  const { brand } = siteContent;
  const navigation = publicNavigation(locale);
  const sectionRef = useRef<HTMLElement>(null);
  // Computed per render, not once at module scope: at module scope this is
  // evaluated once per server process and once per bundle load, so a
  // long-lived container keeps serving last year's copyright after Jan 1,
  // and server/client can disagree across that boundary.
  // Getter local sobre un instante que representa el año civil del NEGOCIO.
  // Este componente es 'use client', así que corre primero en el SSR — en
  // Vercel, en UTC — y de nuevo en el navegador. Entre las 21:00 y las 23:59
  // del 31 de diciembre en Buenos Aires ya es 1 de enero en UTC: el HTML
  // servido decía "© 2027" mientras acá todavía era 2026, y encima el
  // navegador argentino calculaba otra cosa al hidratar.
  const year = businessDateParts(new Date()).year;

  const hasWhatsapp = !isPlaceholder(footer.whatsapp);
  // buildInstagramUrl returns null for anything that wouldn't resolve, so
  // this both replaces the old naive `.replace(/^@/, '')` and doubles as the
  // render guard. It also no longer runs a string method on `footer.instagram`
  // BEFORE the placeholder check — that ordering meant a null/non-string
  // value in the CMS JSON threw and took the whole landing to error.tsx.
  const instagramUrl = isPlaceholder(footer.instagram)
    ? null
    : buildInstagramUrl(String(footer.instagram ?? ''));

  // Each column is gated on having something to SAY, not just on being
  // defined. The placeholder guards used to sit inside the column bodies
  // only, so an unconfigured site rendered three bare headings —
  // "DIRECCIÓN", "CONTACTO", "HORARIOS" — floating over nothing. An empty
  // label is worse than an absent column: it doesn't read as "not
  // applicable", it reads as a broken page, and that suspicion carries
  // straight over to the booking form above it.
  const hasAddress = !isPlaceholder(footer.address);
  const hasHours = !isPlaceholder(footer.hours);
  const hasContact = hasWhatsapp || Boolean(instagramUrl);

  return (
    <footer ref={sectionRef} className="relative border-t border-border bg-bg-secondary">
      {/* AnimatedLine bleeds upward past the footer's own top edge — must
          stay outside the overflow-hidden wrapper below, same reason as
          reservas-section.tsx/nosotros.tsx. */}
      <AnimatedLine sectionRef={sectionRef} toBackground="var(--bg-secondary)" />
      <div className="relative overflow-hidden">
      <ParallaxLayer
        sectionRef={sectionRef}
        speed={40}
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 select-none"
      >
        <div
          className="mx-auto h-64 max-w-[1440px]"
          style={{
            background:
              'radial-gradient(38% 60% at 15% 0%, rgba(109,51,70,0.14) 0%, rgba(109,51,70,0) 70%)',
          }}
        />
      </ParallaxLayer>

      {/* Closing bookend — echoes the Hero's opening wordmark at the other end of the page. */}
      <Container className="pb-6 pt-16 sm:pt-20">
        {/* Capped at the Hero's own H1 ceiling (6rem, hero.tsx) — this
            wordmark echoes the Hero's opening title, so it shouldn't
            physically outsize the thing it's echoing at wide viewports. */}
        <Reveal
          as="p"
          variants={scaleBlurIn}
          className="font-display text-[clamp(2.75rem,9vw,6rem)] font-medium leading-[0.95] tracking-[-0.01em] text-text-primary"
        >
          {brand.name}
        </Reveal>
      </Container>

      <Reveal
        as="div"
        variants={staggerChildren(0.1)}
        amount={0.15}
        className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-12 px-[clamp(1.25rem,5vw,5rem)] pb-16 pt-6 sm:grid-cols-2 lg:grid-cols-4"
      >
        {hasAddress ? (
          <Reveal as="div" variants={fadeUp}>
            <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.18em] text-champagne-dark">
              {locale === 'en' ? 'Address' : 'Dirección'}
            </p>
            <p className="mt-4 max-w-[26ch] text-sm leading-relaxed text-text-secondary">
              {footer.address}
            </p>
          </Reveal>
        ) : null}

        <Reveal as="div" variants={fadeUp}>
          <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.18em] text-champagne-dark">
            {locale === 'en' ? 'Navigation' : 'Navegación'}
          </p>
          <ul className="mt-4 flex flex-col gap-2.5">
            {navigation.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="-my-2 inline-block py-2 text-sm text-text-secondary transition-colors hover:text-text-primary"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </Reveal>

        {hasContact ? (
          <Reveal as="div" variants={fadeUp}>
            <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.18em] text-champagne-dark">
              {locale === 'en' ? 'Contact' : 'Contacto'}
            </p>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm text-text-secondary">
              {hasWhatsapp ? (
                <li>
                  <a
                    href={buildWhatsAppLink(
                      footer.whatsapp,
                      locale === 'en' ? `Hello ${brand.name}!` : `¡Hola ${brand.name}!`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-text-primary"
                  >
                    {footer.whatsapp}
                  </a>
                </li>
              ) : null}
              {instagramUrl ? (
                <li>
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-text-primary"
                  >
                    {footer.instagram}
                  </a>
                </li>
              ) : null}
            </ul>
          </Reveal>
        ) : null}

        {hasHours ? (
          <Reveal as="div" variants={fadeUp}>
            <p className="font-mono text-[0.625rem] font-medium uppercase tracking-[0.18em] text-champagne-dark">
              {locale === 'en' ? 'Hours' : 'Horarios'}
            </p>
            <p className="mt-4 text-sm text-text-secondary">{footer.hours}</p>
          </Reveal>
        ) : null}
      </Reveal>

      <div className="border-t border-border">
        <Container className="flex flex-col gap-2 py-6 text-xs text-text-secondary sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {brand.name}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {/* Always rendered, unlike legalNote: the booking form's consent
                checkbox points at this page, so it has to be reachable from
                the site itself and not only from inside the form. */}
            <a
              href={publicPath(locale, '/privacidad')}
              className="-my-2 inline-block py-2 underline underline-offset-4 transition-colors hover:text-text-primary"
            >
              {locale === 'en' ? 'Privacy policy' : 'Política de privacidad'}
            </a>
            {locale === 'en' || isPlaceholder(footer.legalNote) ? null : (
              <span>{footer.legalNote}</span>
            )}
            <LanguageSwitcher
              locale={locale}
              destination={languageDestination ?? publicPath(locale === 'es' ? 'en' : 'es')}
              className="ml-0 sm:ml-1"
            />
          </div>
        </Container>
      </div>
      </div>
    </footer>
  );
}
