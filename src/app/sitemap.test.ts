import { afterEach, describe, expect, it, vi } from 'vitest';

import sitemap from '@/app/sitemap';
import { db } from '@/lib/db';
import { siteUrl } from '@/lib/site-url';

describe('sitemap', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('still returns the public URLs when the database is temporarily unavailable', async () => {
    vi.spyOn(db.siteContent, 'findFirst').mockRejectedValueOnce(new Error('database offline'));
    vi.spyOn(db.service, 'findFirst').mockRejectedValueOnce(new Error('database offline'));
    vi.spyOn(db.professional, 'findFirst').mockRejectedValueOnce(new Error('database offline'));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const entries = await sitemap();

    // El origen sale de `NEXT_PUBLIC_SITE_URL`, que la verificación fija en
    // otro puerto que el de desarrollo. Escribirlo a mano ataba la prueba al
    // entorno de quien la corre; lo que se afirma es que el sitemap sigue
    // devolviendo las dos rutas públicas, no en qué puerto viven.
    expect(entries.map((entry) => entry.url)).toEqual([siteUrl, `${siteUrl}/en`]);
    expect(entries.every((entry) => entry.lastModified === undefined)).toBe(true);
    expect(entries[0]?.alternates?.languages).toEqual({
      'es-AR': siteUrl,
      en: `${siteUrl}/en`,
    });
    expect(warning).toHaveBeenCalledOnce();
  });
});
