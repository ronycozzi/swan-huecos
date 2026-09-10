/**
 * Keeps the proxy's original admin destination without turning the login
 * form into an open redirect. The returned value is always a local `/admin`
 * path: when Auth.js gives us an absolute callback URL, its host is discarded
 * rather than trusted. That also survives a reverse proxy changing
 * `localhost` to `127.0.0.1`, or a Vercel preview using a generated host.
 */
export function safeAdminCallbackUrl(value: FormDataEntryValue | null): string {
  const candidate = typeof value === 'string' ? value.trim() : '';
  if (!candidate) return '/admin';

  const isAdminPath = (pathname: string) => pathname === '/admin' || pathname.startsWith('/admin/');
  if (isAdminPath(candidate.split(/[?#]/, 1)[0]) && !candidate.startsWith('//')) return candidate;

  try {
    const url = new URL(candidate);
    if (!isAdminPath(url.pathname)) {
      return '/admin';
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/admin';
  }
}
