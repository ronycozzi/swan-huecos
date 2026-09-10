'use client';

import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

/**
 * Admin-panel error boundary. Most admin server actions (admin-schedule.ts,
 * admin-appointments.ts, the toggle actions in admin-services.ts/
 * admin-professionals.ts, site-content.ts's saveSection) have no try/catch
 * of their own — a genuine DB error surfacing from any of them previously
 * fell through to Next's generic default error page with no path back into
 * the panel. This keeps an admin inside the app chrome instead of dumping
 * them onto an unstyled dead end.
 */
export default function AdminError({
  error,
  reset,
  retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  // See the note in src/app/error.tsx — `reset` re-renders the same errored
  // payload, `retry` re-fetches it. Needed here too: an action that throws
  // server-side (a DB error, or requireAdmin rejecting) leaves a cached
  // failure that only a re-fetch clears.
  retry?: () => void;
}) {
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-start gap-4 border border-danger/30 bg-danger-surface px-6 py-8">
      <p className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.24em] text-danger">
        {t('Error', 'Error')}
      </p>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Esta página tuvo un problema.', 'This page had a problem.')}
      </h1>
      <p className="max-w-[48ch] text-sm text-text-secondary">
        {t(
          'No pudimos completar la operación. Podés reintentar o volver al panel principal.',
          'We could not complete the operation. You can try again or return to the dashboard.',
        )}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={retry ?? reset} variant="primary">
          {t('Reintentar', 'Try again')}
        </Button>
        <Button href="/admin" variant="secondary">
          {t('Ir al Dashboard', 'Go to Dashboard')}
        </Button>
      </div>
    </div>
  );
}
