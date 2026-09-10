import type { MetadataRoute } from 'next';

import { db } from '@/lib/db';
import { siteUrl } from '@/lib/site-url';

// El contenido real se edita desde /admin sin rebuild, así que el sitemap
// consulta la última edición real en vez de congelar `new Date()` al momento
// del build — sin esto, lastModified quedaba fijo en la fecha del deploy para
// siempre.
//
// Un día de revalidación y no `force-dynamic`: un crawler pasa cada varios
// días, así que la precisión que gana el tiempo real es nula, y a cambio
// force-dynamic dejaba tres consultas por request en un endpoint público sin
// límite de tasa que cualquiera puede pedir en loop.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The sitemap must remain crawlable during a short database incident. The
  // public URL is known at build time; only its optional last-modified
  // timestamp depends on the database.
  let content: { updatedAt: Date } | null = null;
  let service: { updatedAt: Date } | null = null;
  let professional: { updatedAt: Date } | null = null;

  try {
    [content, service, professional] = await Promise.all([
      db.siteContent.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }),
      db.service.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }),
      db.professional.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }),
    ]);
  } catch (error) {
    // A made-up `lastmod` tells crawlers content changed when it did not.
    // Keep the sitemap crawlable, but omit an unknown timestamp honestly.
    console.warn('sitemap: DB unreachable, omitting lastModified.', error);
  }

  const latest = Math.max(
    ...[content, service, professional].map((row) => row?.updatedAt.getTime() ?? 0),
  );

  const lastModified = latest > 0 ? { lastModified: new Date(latest) } : {};
  const alternates = {
    languages: {
      'es-AR': siteUrl,
      en: `${siteUrl}/en`,
    },
  };

  return [
    { url: siteUrl, ...lastModified, alternates },
    { url: `${siteUrl}/en`, ...lastModified, alternates },
  ];
}
