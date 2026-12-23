'use client';

import { useState } from 'react';

import { formatDuration, waitingSinceLabel, windowLabel } from '@/components/admin/gaps/format';
import { Pager } from '@/components/admin/gaps/pager';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useLocale } from '@/components/i18n/locale-provider';
import type { WaitlistEntryView } from '@/lib/gaps/schema';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

type WaitlistPanelProps = {
  search: string;
  onSearch: (value: string) => void;
  data?: { entries: WaitlistEntryView[]; page: number; pages: number; total: number };
  loading: boolean;
  error?: string;
  onRetry: () => void;
  onPage: (page: number) => void;
  onRemove: (entry: WaitlistEntryView) => void;
  /** Quienes ya recibieron un turno en esta pantalla. */
  hiddenIds: ReadonlySet<string>;
  now: Date;
};

export function WaitlistPanel({
  search,
  onSearch,
  data,
  loading,
  error,
  onRetry,
  onPage,
  onRemove,
  hiddenIds,
  now,
}: WaitlistPanelProps) {
  const locale = useLocale();
  const messages = getAdminMessages(locale);
  const { text: t } = messages;
  const [removing, setRemoving] = useState<WaitlistEntryView>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const entries = data?.entries.filter((entry) => !hiddenIds.has(entry.id));

  return (
    <section aria-labelledby="espera-titulo" className="xl:sticky xl:top-8">
      <h2 id="espera-titulo" className="font-display text-2xl font-medium text-text-primary">
        {t('En espera', 'Waiting list')}
      </h2>
      <div className="mt-3 border border-border bg-surface-solid">
        <div className="border-b border-border p-4">
          <Input
            label={t('Buscar por nombre', 'Search by name')}
            type="search"
            value={search}
            maxLength={80}
            onChange={(event) => onSearch(event.target.value)}
          />
        </div>

        <div aria-busy={loading}>
          {error ? (
            <ErrorState
              className="m-4"
              title={localizeAdminActionError(error, locale)}
              action={
                <Button variant="secondary" size="sm" tone="danger" onClick={onRetry}>
                  {t('Reintentar', 'Try again')}
                </Button>
              }
            />
          ) : !entries ? (
            <div className="space-y-5 p-4">
              <span className="sr-only">{t('Cargando la espera', 'Loading the waiting list')}</span>
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              ))}
            </div>
          ) : entries.length === 0 ? (
            <EmptyState
              title={
                search
                  ? t(`Nadie en espera se llama “${search}”`, `Nobody waiting matches “${search}”`)
                  : t('No hay nadie esperando', 'Nobody is waiting')
              }
              description={
                search
                  ? undefined
                  : t(
                      'Cuando alguien pida un turno y no haya lugar, sumalo acá.',
                      'When someone wants an appointment and there is no room, add them here.',
                    )
              }
            />
          ) : (
            <ul
              className={loading ? 'divide-y divide-border opacity-60' : 'divide-y divide-border'}
            >
              {entries.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text-primary">
                      {entry.firstName} {entry.lastName}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-text-secondary">
                      {entry.serviceName}, {formatDuration(entry.durationMinutes)}
                      <br />
                      {windowLabel(entry.window, messages)} ·{' '}
                      {waitingSinceLabel(entry.waitingSince, now, messages)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="-mr-1 shrink-0 px-1 py-1 text-xs text-text-secondary underline decoration-dotted underline-offset-4 transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
                    onClick={() => {
                      setRemoving(entry);
                      setConfirmOpen(true);
                    }}
                  >
                    {t('Quitar', 'Remove')}
                    <span className="sr-only">
                      {' '}
                      {entry.firstName} {entry.lastName}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {data && !error ? (
          <Pager
            label={t('Páginas de la espera', 'Waiting list pages')}
            page={data.page}
            pages={data.pages}
            onChange={onPage}
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          if (removing) onRemove(removing);
        }}
        title={t(
          `¿Quitar a ${removing?.firstName ?? ''} de la espera?`,
          `Remove ${removing?.firstName ?? ''} from the waiting list?`,
        )}
        description={t(
          'Deja de aparecer cuando se libere un lugar. Podés volver a sumarla cuando quieras.',
          'They will no longer show up when a slot opens. You can add them again anytime.',
        )}
        confirmLabel={t('Quitar', 'Remove')}
      />
    </section>
  );
}
