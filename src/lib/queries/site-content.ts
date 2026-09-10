import { cache } from 'react';

import { db } from '@/lib/db';
import { siteContent as defaults } from '@/lib/data/site-content';
import { isPlaceholder } from '@/lib/is-placeholder';

const EDITABLE_KEYS = ['hero', 'nosotros', 'profesionales', 'footer'] as const;
export type SiteContentKey = (typeof EDITABLE_KEYS)[number];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function stringField(record: Record<string, unknown>, key: string, fallback: string): string {
  const value = record[key];
  return typeof value === 'string' ? value : fallback;
}

function paragraphsField(record: Record<string, unknown>, fallback: readonly string[]): string[] {
  const value = record.paragraphs;
  if (!Array.isArray(value)) return [...fallback];
  const paragraphs = value.filter((item): item is string => typeof item === 'string');
  return paragraphs.length > 0 ? paragraphs : [...fallback];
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
 *
 * Memoizada por request con `cache` de React: `layout.tsx` la llama desde
 * `generateMetadata` y `page.tsx` otra vez para el render, en el mismo
 * request y con el mismo resultado. Sin esto eran dos consultas idénticas por
 * visita — de las 12 que medí en el render de la landing, una era ésta
 * repetida.
 */
export const getSiteContent = cache(async function getSiteContent(): Promise<typeof defaults> {
  let rows: Awaited<ReturnType<typeof db.siteContent.findMany>> = [];
  try {
    rows = await db.siteContent.findMany({ where: { key: { in: [...EDITABLE_KEYS] } } });
  } catch (error) {
    console.warn('getSiteContent: DB unreachable, using static defaults.', error);
  }
  const overrides = new Map(rows.map((row) => [row.key, row.value]));

  // JSON columns carry no field-level runtime types. A manual import or a
  // partial migration can legally store `{ whatsapp: 123 }` or
  // `{ paragraphs: "texto" }`; spreading that object and casting it only
  // silences TypeScript, then the footer calls `.includes()` on a number or
  // Nosotros calls `.map()` on a string and the entire public page crashes.
  // Keep every valid field and fall back only for the malformed ones.
  const hero = asRecord(overrides.get('hero'));
  const nosotros = asRecord(overrides.get('nosotros'));
  const profesionales = asRecord(overrides.get('profesionales'));
  const footer = asRecord(overrides.get('footer'));

  return {
    ...defaults,
    hero: {
      title: stringField(hero, 'title', defaults.hero.title),
      subtitle: stringField(hero, 'subtitle', defaults.hero.subtitle),
      ctaPrimary: stringField(hero, 'ctaPrimary', defaults.hero.ctaPrimary),
      ctaSecondary: stringField(hero, 'ctaSecondary', defaults.hero.ctaSecondary),
    } as typeof defaults.hero,
    nosotros: {
      eyebrow: stringField(nosotros, 'eyebrow', defaults.nosotros.eyebrow),
      title: stringField(nosotros, 'title', defaults.nosotros.title),
      paragraphs: paragraphsField(nosotros, defaults.nosotros.paragraphs),
    } as unknown as typeof defaults.nosotros,
    profesionales: {
      eyebrow: stringField(profesionales, 'eyebrow', defaults.profesionales.eyebrow),
      title: stringField(profesionales, 'title', defaults.profesionales.title),
      description: stringField(
        profesionales,
        'description',
        defaults.profesionales.description,
      ),
    } as typeof defaults.profesionales,
    footer: {
      whatsapp: stringField(footer, 'whatsapp', defaults.footer.whatsapp),
      instagram: stringField(footer, 'instagram', defaults.footer.instagram),
      address: stringField(footer, 'address', defaults.footer.address),
      hours: stringField(footer, 'hours', defaults.footer.hours),
      legalNote: stringField(footer, 'legalNote', defaults.footer.legalNote),
    } as typeof defaults.footer,
  };
});

/**
 * The footer as the PUBLIC pages may serialize it.
 *
 * Rendering already hid every unfilled field, but hiding a render does not
 * hide the data: `footer` is handed to a client component, so the whole
 * object travels inside the RSC payload embedded in the HTML. A visitor
 * reading view-source found `[Completar: dirección]`, `[Completar: número de
 * WhatsApp]` and the rest sitting there — the same class of leak as the
 * prices in queries/catalog.ts, and the clearest possible signal that the
 * site is a half-filled template.
 *
 * Blanked rather than dropped: every consumer already guards with
 * `isPlaceholder`, and an empty string is a placeholder by that definition,
 * so behaviour is identical. NOT applied inside `getSiteContent` itself —
 * /admin/contenido prefills its form from it and needs the markers to hint
 * what goes in each field, and launch-readiness needs them to count what is
 * still missing.
 */
export function publicFooter(footer: typeof defaults.footer): typeof defaults.footer {
  const clean = (value: string) => (isPlaceholder(value) ? '' : value);
  return {
    whatsapp: clean(footer.whatsapp),
    instagram: clean(footer.instagram),
    address: clean(footer.address),
    hours: clean(footer.hours),
    legalNote: clean(footer.legalNote),
  } as typeof defaults.footer;
}
