import { siteContent } from '@/lib/data/site-content';
import type { OpenBusinessHours } from '@/lib/queries/catalog';
import type { Service } from '@/lib/data/types';
import { isPlaceholder } from '@/lib/is-placeholder';
import { normalizePhoneForDisplay } from '@/lib/whatsapp';
import { siteUrl } from '@/lib/site-url';
import { buildInstagramUrl } from '@/lib/instagram';
import { publicPath, type PublicLocale } from '@/lib/public-i18n';

const SCHEMA_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

type StructuredDataProps = {
  footer: (typeof siteContent)['footer'];
  businessHours: OpenBusinessHours[];
  services: Service[];
  locale: PublicLocale;
};

/**
 * LocalBusiness JSON-LD — only includes fields with real data. Contact
 * details start as "[Completar: ...]" placeholders (see site-content.ts);
 * publishing those as structured data would show broken info in search
 * results, so each field is skipped until an admin fills it in via
 * /admin/contenido.
 */
export function StructuredData({ footer, businessHours, services, locale }: StructuredDataProps) {
  const path = publicPath(locale, '/');
  const canonicalUrl = `${siteUrl}${path === '/' ? '' : path}`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    name: siteContent.brand.name,
    url: canonicalUrl,
    inLanguage: locale === 'en' ? 'en' : 'es-AR',
  };

  if (!isPlaceholder(footer.address)) {
    schema.address = {
      '@type': 'PostalAddress',
      streetAddress: footer.address,
      addressCountry: 'AR',
    };
  }
  if (!isPlaceholder(footer.whatsapp)) {
    // Same normalization the WhatsApp deep link uses — admins type the
    // number in local format, but structured data expects international.
    schema.telephone = normalizePhoneForDisplay(footer.whatsapp);
  }
  if (!isPlaceholder(footer.instagram)) {
    // Shared helper, same as the footer link — this was a copy-pasted
    // `.replace(/^@/, '')`, so a pasted profile URL shipped a broken
    // `sameAs` to search engines too.
    const instagramUrl = buildInstagramUrl(String(footer.instagram ?? ''));
    if (instagramUrl) schema.sameAs = [instagramUrl];
  }
  if (businessHours.length > 0) {
    schema.openingHoursSpecification = businessHours.map((hours) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: SCHEMA_WEEKDAYS[hours.weekday],
      opens: hours.opensAt,
      closes: hours.closesAt,
    }));
  }

  if (services.length > 0) {
    schema.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: locale === 'en' ? `Services at ${siteContent.brand.name}` : `Servicios de ${siteContent.brand.name}`,
      itemListElement: services.map((service) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: service.name,
          description: service.shortDescription,
          category: service.category,
        },
      })),
    };
  }

  // Escape "</" so a field value can't prematurely close the script tag.
  const json = JSON.stringify(schema).replace(/</g, '\\u003c');
  const websiteJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteContent.brand.name,
    url: canonicalUrl,
    inLanguage: locale === 'en' ? 'en' : 'es-AR',
  }).replace(/</g, '\\u003c');

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: websiteJson }} />
    </>
  );
}
