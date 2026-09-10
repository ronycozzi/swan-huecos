'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { siteContent } from '@/lib/data/site-content';

/**
 * Root error boundary — catches any uncaught throw from a Server Component
 * render (e.g. a transient DB outage hitting `getActiveServices()`/
 * `getProfessionals()` on the public landing page, which had NO try/catch
 * anywhere in the render tree before this). Without this file, that class
 * of failure fell straight through to Next's generic, unstyled default
 * error page — on the revenue-facing homepage, with no way back for a real
 * client. This gives them the site's own voice and a retry button instead.
 */
export default function GlobalError({
  error,
  reset,
  retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  // Next 16.3 passes `retry` alongside `reset` and stabilized it in exactly
  // this version. `reset()` only clears the boundary's own state and
  // re-renders the SAME cached (errored) RSC payload, so for a
  // server-render failure — the case this boundary exists for — it throws
  // again instantly and the button reads as dead. `retry()` re-fetches
  // first, which is what actually recovers. Kept optional + falling back to
  // `reset` so a client-thrown error (where remounting IS enough) still
  // works, and so this doesn't hard-break if the prop ever goes away.
  retry?: () => void;
}) {
  const english = usePathname().startsWith('/en');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center bg-bg-primary text-text-primary">
      <Container className="flex flex-col items-start gap-6 py-24">
        <p className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.24em] text-champagne-dark">
          {siteContent.brand.name}
        </p>
        <h1 className="font-display text-3xl font-medium leading-tight text-text-primary sm:text-4xl">
          {english ? 'Something did not go as expected.' : 'Algo no salió como esperábamos.'}
        </h1>
        <p className="max-w-[48ch] text-text-secondary">
          {english
            ? 'We had a technical problem loading this page. Please try again in a moment.'
            : 'Tuvimos un problema técnico al cargar esta página. Probá de nuevo en un momento.'}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={retry ?? reset} variant="primary">
            {english ? 'Try again' : 'Reintentar'}
          </Button>
          <Button href={english ? '/en' : '/'} variant="secondary">
            {english ? 'Back to home' : 'Volver al inicio'}
          </Button>
        </div>
      </Container>
    </div>
  );
}
