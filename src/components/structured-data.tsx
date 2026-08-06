import type { siteContent } from '@/lib/data/site-content';
import type { OpenBusinessHours } from '@/lib/queries/catalog';
import { isPlaceholder } from '@/lib/is-placeholder';
import { siteUrl } from '@/lib/site-url';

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
};

/**
 * LocalBusiness JSON-LD — only includes fields with real data. Contact
 * details start as "[Completar: ...]" placeholders (see site-content.ts);
 * publishing those as structured data would show broken info in search
 * results, so each field is skipped until an admin fills it in via
 * /admin/contenido.
 */
export function StructuredData({ footer, businessHours }: StructuredDataProps) {
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    name: 'Swan Estética',
    url: siteUrl,
  };

  if (!isPlaceholder(footer.address)) {
    schema.address = { '@type': 'PostalAddress', streetAddress: footer.address };
  }
  if (!isPlaceholder(footer.whatsapp)) {
    schema.telephone = footer.whatsapp;
  }
  if (businessHours.length > 0) {
    schema.openingHoursSpecification = businessHours.map((hours) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: SCHEMA_WEEKDAYS[hours.weekday],
      opens: hours.opensAt,
      closes: hours.closesAt,
    }));
  }

  // Escape "</" so a field value can't prematurely close the script tag.
  const json = JSON.stringify(schema).replace(/</g, '\\u003c');

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
