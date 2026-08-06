import { headers } from 'next/headers';

/**
 * Best-effort client IP for rate limiting. Trusts `x-forwarded-for`, which
 * is only safe behind a reverse proxy that sets it itself (Vercel, most
 * managed hosts) — a self-hosted deployment directly exposed to the
 * internet would need to strip/validate this header upstream instead.
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return h.get('x-real-ip') ?? 'unknown';
}
