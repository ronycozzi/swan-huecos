import type { NextConfig } from "next";

// A strict Content-Security-Policy is deliberately not set here yet — this
// app renders inline `style` attributes (Framer Motion's scroll-driven
// transforms) that a CSP without `unsafe-inline` on style-src would break,
// and shipping that untested risks silently breaking animations. The rest
// of the standard hardening headers below carry no such risk. Flagged as a
// follow-up rather than guessed at.
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Ignored by browsers on plain HTTP — harmless to send unconditionally,
  // and takes effect automatically once the site is served over HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Emits a self-contained `.next/standalone` server bundle for the
  // Dockerfile-based deploy path (docs/despliegue.md). Purely additive —
  // `next dev`/`next start` behave exactly as before either way.
  output: "standalone",
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
