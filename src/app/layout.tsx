import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import { isPreviewDeployment, siteUrl } from '@/lib/site-url';
import { getSiteContent } from '@/lib/queries/site-content';
import { siteContent } from '@/lib/data/site-content';
import { ANALYTICS_CONSENT_STORAGE_KEY, gaMeasurementId } from '@/lib/analytics/config';
import { googleSiteVerification } from '@/lib/google-search-console';

// Pesos recortados a los que realmente se usan. `next/font` autohospeda y
// PRECARGA un archivo por combinación peso×estilo, así que cada peso de
// más es una descarga bloqueante en el primer render que nadie consume.
// Verificado por grep: font-display solo aparece con font-medium (500) o
// sin clase de peso (400, heredado); no hay ni un font-semibold sobre el
// serif, así que 600 normal y 600 itálica se bajaban para nada.
const display = Cormorant_Garamond({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['400', '500'],
  style: ['normal', 'italic'],
});

// 700 se cargaba y no hay un solo `font-bold` en toda la app.
const body = Plus_Jakarta_Sans({
  variable: '--font-body',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
});

/** Capa tipográfica utilitaria — precios, duraciones, timestamps, chrome
 * numérico. Contraste deliberado contra el serif editorial: "editorial vs.
 * preciso", no una tercera fuente decorativa. */
const mono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  weight: ['400', '500'],
});

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  const title = `${siteContent.brand.name} | ${siteContent.brand.tagline}`;
  const description = content.hero.subtitle;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: title,
      template: `%s · ${siteContent.brand.name}`,
    },
    description,
    alternates: {
      canonical: '/',
      languages: {
        'es-AR': '/',
        en: '/en',
      },
    },
    openGraph: {
      title,
      description,
      url: '/',
      type: 'website',
      locale: 'es_AR',
      siteName: siteContent.brand.name,
    },
    twitter: {
      // Upgraded from "summary" now that opengraph-image.tsx exists: with a
      // 1200×630 image, "summary" would crop it into a small square thumb.
      // The image itself is injected by the file convention — declaring it
      // here too would emit it twice.
      card: 'summary_large_image',
      title,
      description,
    },
    verification: googleSiteVerification ? { google: googleSiteVerification } : undefined,
    robots: isPreviewDeployment ? { index: false, follow: false } : undefined,
  };
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="es-AR"
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      {gaMeasurementId ? (
        <Script id="ga-consent-default" strategy="beforeInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            var swanAnalyticsConsent;
            try { swanAnalyticsConsent = localStorage.getItem('${ANALYTICS_CONSENT_STORAGE_KEY}'); } catch (e) {}
            gtag('consent', 'default', {
              analytics_storage: swanAnalyticsConsent === 'granted' ? 'granted' : 'denied',
              ad_storage: 'denied',
              ad_user_data: 'denied',
              ad_personalization: 'denied',
              wait_for_update: 500
            });
          `}
        </Script>
      ) : null}
      <body className="min-h-full flex flex-col bg-bg-primary text-text-primary font-body">
        {/* Tactile film grain — pure CSS/SVG, no asset, no JS. `fixed` keeps it
            out of the body's own flex layout entirely. */}
        <div
          aria-hidden
          className="grain-overlay pointer-events-none fixed inset-0 z-[999] opacity-[0.05]"
        />
        {children}
      </body>
    </html>
  );
}
