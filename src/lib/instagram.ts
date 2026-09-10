/**
 * Mirrors `lib/whatsapp.ts`: the admin types a handle into a free-text CMS
 * field, and every consumer needs the same normalization to build a working
 * URL. Previously each call site did a bare `handle.replace(/^@/, '')`,
 * which only covers one of the shapes an admin actually enters — pasting
 * the full profile URL straight from the browser bar (the most likely
 * behavior) produced `https://instagram.com/https://instagram.com/foo`.
 *
 * Handled: `@usuario`, `usuario`, `instagram.com/usuario`,
 * `https://www.instagram.com/usuario/`, stray whitespace, a trailing slash,
 * and query strings like `?igsh=...` that Instagram's own share links add.
 */
export function normalizeInstagramHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/^instagram\.com\//i, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '')
    .replace(/^@+/, '')
    .trim();
}

/** Public profile URL, or null when the handle isn't usable as one. */
export function buildInstagramUrl(raw: string): string | null {
  const handle = normalizeInstagramHandle(raw);
  // Instagram usernames are letters, digits, dots and underscores. Anything
  // else (a space, a full name typed by mistake) would produce a 404 link,
  // so render nothing rather than something broken.
  if (!handle || !/^[A-Za-z0-9._]+$/.test(handle)) return null;
  return `https://instagram.com/${handle}`;
}
