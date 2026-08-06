import { db } from '@/lib/db';
import { siteContent as defaults } from '@/lib/data/site-content';

const EDITABLE_KEYS = ['hero', 'nosotros', 'profesionales', 'footer'] as const;
export type SiteContentKey = (typeof EDITABLE_KEYS)[number];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/**
 * Merges saved overrides (SiteContent rows) over the static defaults, per
 * editable section. A section with no row yet falls back to the default
 * untouched, so the site never breaks before an admin edits anything.
 */
export async function getSiteContent(): Promise<typeof defaults> {
  const rows = await db.siteContent.findMany({ where: { key: { in: [...EDITABLE_KEYS] } } });
  const overrides = new Map(rows.map((row) => [row.key, row.value]));

  return {
    ...defaults,
    hero: { ...defaults.hero, ...asRecord(overrides.get('hero')) } as typeof defaults.hero,
    nosotros: { ...defaults.nosotros, ...asRecord(overrides.get('nosotros')) } as typeof defaults.nosotros,
    profesionales: {
      ...defaults.profesionales,
      ...asRecord(overrides.get('profesionales')),
    } as typeof defaults.profesionales,
    footer: { ...defaults.footer, ...asRecord(overrides.get('footer')) } as typeof defaults.footer,
  };
}
