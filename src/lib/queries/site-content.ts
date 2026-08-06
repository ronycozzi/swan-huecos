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
 *
 * Also falls back to defaults if the DB is unreachable — this is called
 * from the root layout's generateMetadata(), which Next.js evaluates even
 * for statically-prerendered routes like /_not-found. A Docker build (or
 * any CI build step) with no live DB would otherwise fail the whole build
 * over a metadata lookup. A real runtime DB outage still surfaces loudly
 * from the sibling getActiveServices()/getProfessionals() calls on the
 * actual page — this fallback only protects the metadata-only paths.
 */
export async function getSiteContent(): Promise<typeof defaults> {
  let rows: Awaited<ReturnType<typeof db.siteContent.findMany>> = [];
  try {
    rows = await db.siteContent.findMany({ where: { key: { in: [...EDITABLE_KEYS] } } });
  } catch (error) {
    console.warn('getSiteContent: DB unreachable, using static defaults.', error);
  }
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
