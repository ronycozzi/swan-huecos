import type { NextConfig } from 'next';

// La CSP que efectivamente se envía. `style-src` y `script-src` llevan
// 'unsafe-inline' porque Motion escribe transforms como atributo `style` y
// Next inyecta su propio bootstrap inline: sacarlo sin nonces rompe las
// animaciones y la hidratación. Lo demás sí queda acotado a 'self' más los
// hosts concretos que se usan (GA4, que además sólo carga con
// consentimiento, y el Blob de Vercel para las imágenes del admin).
// Endurecerlo del todo pide render dinámico con nonce en toda la app; queda
// como paso siguiente, no como algo pendiente de decidir.
const isDevelopment = process.env.NODE_ENV === 'development';
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ''} https://www.googletagmanager.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.google-analytics.com https://*.public.blob.vercel-storage.com",
  "font-src 'self'",
  "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  // Ignored by browsers on plain HTTP — harmless to send unconditionally,
  // and takes effect automatically once the site is served over HTTPS.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

// The root layout stays static and supplies the canonical Spanish `<html
// lang>`. The English route synchronizes that attribute during hydration;
// this response header makes its language unambiguous to non-JS consumers
// (including crawlers) from the first byte without opting public pages out
// of ISR.
const ENGLISH_LANGUAGE_HEADER = [{ key: 'Content-Language', value: 'en' }];

const nextConfig: NextConfig = {
  experimental: {
    // Multipart encoding adds a small amount of overhead. The action itself
    // still enforces the user-facing 5 MB image limit.
    serverActions: { bodySizeLimit: '6mb' },
  },
  // Emits a self-contained `.next/standalone` server bundle for the
  // Dockerfile-based deploy path (docs/despliegue.md). Purely additive —
  // `next dev`/`next start` behave exactly as before either way.
  // Vercel applies its own Next.js output tracing. `standalone` remains for
  // the Docker path, where the Dockerfile consumes `.next/standalone`.
  ...(process.env.VERCEL ? {} : { output: 'standalone' as const }),
  // `next dev` only serves its JS/RSC assets to requests whose Host header
  // matches localhost by default — loading the site from a phone over
  // Tailscale (or plain LAN) otherwise renders a blank, unstyled page even
  // though the initial HTML request succeeds. Dev-only; has no effect on
  // `next start`/production.
  allowedDevOrigins: ['100.124.76.93', '192.168.0.248'],
  images: {
    // Por defecto next/image solo negocia WebP. AVIF comprime ~20-30% mejor
    // sobre las fotos de servicios (684 KB de JPEG hoy) y el navegador que
    // no lo soporte cae a WebP por content negotiation, así que no hay
    // riesgo de compatibilidad. El costo es build-time y es despreciable
    // para 7 imágenes.
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
        pathname: '/swan/**',
        search: '',
      },
    ],
  },
  // The production database can still contain this legacy local upload
  // reference from the demo seed. The file was never shipped, so both the
  // hero and the service card asked next/image to optimize a 404. Keep the
  // stored record stable and serve the bundled editorial replacement until
  // a buyer uploads their own image from the admin panel.
  async rewrites() {
    return [
      {
        source: '/images/servicios/949fec2b-1041-4707-ab4f-916f8b8ea88d.jpg',
        destination: '/images/servicios/tratamientos-corporales.jpg',
      },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: SECURITY_HEADERS },
      { source: '/en/:path*', headers: ENGLISH_LANGUAGE_HEADER },
    ];
  },
};

export default nextConfig;
