import { describe, expect, it } from 'vitest';

import { isSiteImageReference } from '@/lib/storage/site-images';

describe('site image references', () => {
  it('accepts existing bundled paths for the matching collection', () => {
    expect(isSiteImageReference('/images/servicios/pilates.jpg', 'servicios')).toBe(true);
    expect(
      isSiteImageReference(
        '/images/profesionales/949fec2b-1041-4707-ab4f-916f8b8ea88d.webp',
        'profesionales',
      ),
    ).toBe(true);
  });

  it('accepts only Swan paths from public Vercel Blob hosts', () => {
    const serviceUrl =
      'https://example.public.blob.vercel-storage.com/swan/servicios/949fec2b-1041-4707-ab4f-916f8b8ea88d.jpg';

    expect(isSiteImageReference(serviceUrl, 'servicios')).toBe(true);
    expect(isSiteImageReference(serviceUrl, 'profesionales')).toBe(false);
    expect(
      isSiteImageReference(
        'https://example.public.blob.vercel-storage.com/otro/servicios/949fec2b-1041-4707-ab4f-916f8b8ea88d.jpg',
        'servicios',
      ),
    ).toBe(false);
  });

  it('rejects lookalike hosts, credentials and query strings', () => {
    const pathname = '/swan/servicios/949fec2b-1041-4707-ab4f-916f8b8ea88d.jpg';

    expect(
      isSiteImageReference(
        `https://public.blob.vercel-storage.com.evil.test${pathname}`,
        'servicios',
      ),
    ).toBe(false);
    expect(
      isSiteImageReference(
        `https://user@example.public.blob.vercel-storage.com${pathname}`,
        'servicios',
      ),
    ).toBe(false);
    expect(
      isSiteImageReference(
        `https://example.public.blob.vercel-storage.com${pathname}?download=1`,
        'servicios',
      ),
    ).toBe(false);
  });
});
