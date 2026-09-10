const FALLBACK = 'http://localhost:3000';

/** Preview deployments must never compete with the canonical public site. */
export const isPreviewDeployment = process.env.VERCEL_ENV === 'preview';

function previewUrl(): string | undefined {
  const raw = process.env.VERCEL_URL?.trim();
  if (!raw) return undefined;
  try {
    return new URL(raw.startsWith('http') ? raw : `https://${raw}`).origin;
  } catch {
    return undefined;
  }
}

/**
 * Absolute origin used for canonical URLs, Open Graph, the sitemap and the
 * JSON-LD. `NEXT_PUBLIC_*` values are inlined at BUILD time, so getting this
 * wrong cannot be corrected by fixing the environment afterwards — the wrong
 * string is already compiled into the bundle and every crawler sees it.
 *
 * The bare `?? 'http://localhost:3000'` failed silently, and the Dockerfile
 * never passed the variable in at all, so the production image was
 * guaranteed to ship `og:url = http://localhost:3000`, a canonical pointing
 * at localhost and a sitemap listing it. Google would treat the real domain
 * as a duplicate of an unreachable host and every shared link would preview
 * nothing. Nothing in the build output looked wrong.
 *
 * So a production build now fails loudly instead — both when the variable is
 * missing and when it still points at localhost, since the second is what a
 * half-configured deploy actually looks like. Local production builds (which
 * are legitimately localhost) opt out with ALLOW_LOCALHOST_SITE_URL=true,
 * the same escape-hatch shape prisma/seed.ts uses for ALLOW_PRODUCTION_SEED.
 */
function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  // Vercel makes VERCEL_URL available while building a preview but its
  // Production-only env vars are intentionally absent there. Use that unique
  // preview origin so the build succeeds without accidentally canonicalizing
  // a preview to the public production site.
  const preview = isPreviewDeployment ? previewUrl() : undefined;
  const resolved = preview ?? configured;
  const isProduction = process.env.NODE_ENV === 'production';
  const allowLocalhost = process.env.ALLOW_LOCALHOST_SITE_URL === 'true';

  if (!isProduction || allowLocalhost) return resolved || FALLBACK;

  if (!resolved) {
    throw new Error(
      'Falta NEXT_PUBLIC_SITE_URL. Es obligatoria en producción: se inlinea en el build, ' +
        'así que un build sin ella publica canonical, og:url y sitemap apuntando a localhost, ' +
        'y no se corrige sin volver a buildear. Ejemplo: ' +
        'NEXT_PUBLIC_SITE_URL=https://www.swanestetica.com (ver docs/despliegue.md). ' +
        'Para un build de producción local, ALLOW_LOCALHOST_SITE_URL=true.',
    );
  }

  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(resolved)) {
    throw new Error(
      `NEXT_PUBLIC_SITE_URL apunta a ${resolved} en un build de producción. ` +
        'Poné el dominio real, o ALLOW_LOCALHOST_SITE_URL=true si es un build local a propósito.',
    );
  }

  return resolved;
}

export const siteUrl = resolveSiteUrl();
