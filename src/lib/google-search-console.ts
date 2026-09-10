/**
 * Accept either the token by itself or the complete meta tag copied from
 * Search Console. Supporting both avoids the most common setup mistake:
 * storing `<meta ...>` as the content value and rendering a broken tag.
 */
export function normalizeGoogleSiteVerification(value: string | undefined): string | null {
  if (!value) return null;

  const trimmed = value.trim();
  const contentMatch = trimmed.match(/content=["']([^"']+)["']/i);
  const token = (contentMatch?.[1] ?? trimmed).trim();

  return /^[A-Za-z0-9_-]{10,200}$/.test(token) ? token : null;
}

export const googleSiteVerification = normalizeGoogleSiteVerification(
  process.env.GOOGLE_SITE_VERIFICATION,
);

