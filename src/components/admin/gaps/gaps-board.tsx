'use client';

import { useState } from 'react';

import { AgendaDayHeading } from '@/components/admin/appointment-agenda';
import { formatDuration } from '@/components/admin/gaps/format';
import { GapRow, type Recovery } from '@/components/admin/gaps/gap-row';
import { Pager } from '@/components/admin/gaps/pager';
import { WaitlistForm } from '@/components/admin/gaps/waitlist-form';
import { WaitlistPanel } from '@/components/admin/gaps/waitlist-panel';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useLocale } from '@/components/i18n/locale-provider';
import { businessIsoDate } from '@/lib/business-time';
import { messageOf, request } from '@/lib/gaps/client';
import {
  assignedSchema,
  gapListSchema,
  removedSchema,
  waitlistSchema,
  type Gap,
  type GapList,
  type WaitlistEntryView,
} from '@/lib/gaps/schema';
import { useRequest } from '@/lib/gaps/use-request';
import { useUrlState } from '@/lib/gaps/use-url-state';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

type GapsBoardProps = {
  services: { id: string; name: string }[];
  professionals: { id: string; name: string }[];
};

/** En la URL, para poder cerrar el hueco que se abre solo. */
const NONE_OPEN = 'ninguno';

const FILTERS = ['servicio', 'profesional', 'dia'] as const;

function groupByDay(gaps: Gap[]): { isoDate: string; gaps: Gap[] }[] {
  const days: { isoDate: string; gaps: Gap[] }[] = [];
  for (const gap of gaps) {
    const last = days[days.length - 1];
    if (last?.isoDate === gap.isoDate) last.gaps.push(gap);
    else days.push({ isoDate: gap.isoDate, gaps: [gap] });
  }
  return days;
}

export function GapsBoard({ services, professionals }: GapsBoardProps) {
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  const showToast = useToast();
  const { params, setParams } = useUrlState();
  const [now] = useState(() => new Date());
  const [formOpen, setFormOpen] = useState(false);
  const [failure, setFailure] = useState<string>();
  const simulateFailure = params.get('fallar') === '1';

  const gapQuery = new URLSearchParams();
  for (const name of [...FILTERS, 'pagina']) {
    const value = params.get(name);
    if (value) gapQuery.set(name, value);
  }
  const gaps = useRequest(`/api/admin/huecos?${gapQuery}`, gapListSchema);

  const search = params.get('buscar') ?? '';
  const waitlistQuery = new URLSearchParams({
    buscar: search,
    pagina: params.get('espera') ?? '1',
  });
  const waitlist = useRequest(`/api/admin/espera?${waitlistQuery}`, waitlistSchema);

  /**
   * Lo que se acaba de dar, por hueco, encima de lo que mandó el servidor.
   *
   * Se anota ANTES de que el servidor conteste. Si dice que no, alcanza con
   * borrar la anotación para que todo vuelva a como estaba: la lista original
   * nunca se tocó.
   */
  const [recoveries, setRecoveries] = useState<ReadonlyMap<string, Recovery>>(new Map());

  // Una lista nueva del servidor ya trae estos cambios adentro. Conservarlos
  // encima los contaría dos veces.
  const [seenData, setSeenData] = useState<GapList>();
  if (gaps.data && gaps.data !== seenData) {
    setSeenData(gaps.data);
    setRecoveries(new Map([...recoveries].filter(([, recovery]) => !recovery.saved)));
  }

  const givenIds = new Set([...recoveries.values()].map((recovery) => recovery.entry.id));
  const hasFilters = FILTERS.some((name) => params.has(name));
  const clearedFilters = Object.fromEntries(
    [...FILTERS, 'pagina', 'hueco'].map((name) => [name, undefined]),
  );

  const candidatesOf = (gap: Gap) => gap.candidates.filter((entry) => !givenIds.has(entry.id));
  const openParam = params.get('hueco');
  const openId =
    openParam ??
    gaps.data?.gaps.find((gap) => !recoveries.has(gap.id) && candidatesOf(gap).length > 0)?.id;

  async function assign(gap: Gap, entry: WaitlistEntryView) {
    setFailure(undefined);
    setRecoveries((current) => new Map(current).set(gap.id, { entry, saved: false }));
    setParams({ hueco: undefined }, 'replace');
    try {
      await request(`/api/admin/huecos/${gap.id}/asignar`, assignedSchema, {
        method: 'POST',
        body: { entryId: entry.id },
        simulateFailure,
      });
      setRecoveries((current) => new Map(current).set(gap.id, { entry, saved: true }));
      showToast({
        tone: 'success',
        message: t(`El turno es de ${entry.firstName}.`, `${entry.firstName} has the slot.`),
      });
    } catch (error) {
      setRecoveries((current) => {
        const next = new Map(current);
        next.delete(gap.id);
        return next;
      });
      setParams({ hueco: gap.id }, 'replace');
      setFailure(
        t(
          `No se le dio el turno a ${entry.firstName} ${entry.lastName}. `,
          `${entry.firstName} ${entry.lastName} did not get the slot. `,
        ) + localizeAdminActionError(messageOf(error), locale),
      );
    }
  }

  async function remove(entry: WaitlistEntryView) {
    try {
      await request(`/api/admin/espera/${entry.id}`, removedSchema, {
        method: 'DELETE',
        simulateFailure,
      });
      gaps.reload();
      waitlist.reload();
    } catch (error) {
      showToast({ tone: 'danger', message: localizeAdminActionError(messageOf(error), locale) });
    }
  }

  const summary = gaps.data?.summary;
  const givenGaps = (gaps.data?.gaps ?? []).filter((gap) => recoveries.has(gap.id));
  const givenMinutes = givenGaps.reduce((sum, gap) => sum + gap.end - gap.start, 0);
  const figures = [
    {
      label: t('huecos por cubrir', 'open slots'),
      value: summary && String(summary.open - givenGaps.length),
    },
    {
      label: t('sin vender en 30 días', 'unsold in 30 days'),
      value: summary && formatDuration(summary.openMinutes - givenMinutes),
    },
    {
      label: t('recuperados este mes', 'recovered this month'),
      value: summary && String(summary.recoveredThisMonth + givenGaps.length),
    },
    {
      label: t('personas en espera', 'people waiting'),
      value: summary && String(summary.waiting - givenGaps.length),
    },
  ];

  return (
    <div>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-[-0.015em] text-text-primary sm:text-4xl">
            {t('Huecos', 'Open slots')}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
            {t(
              'Turnos que se cancelaron y todavía se pueden vender, con quién de la espera puede ocuparlos.',
              'Cancelled appointments you can still sell, and who on the waiting list can take them.',
            )}
          </p>
        </div>
        <Button size="sm" className="min-h-10 px-4 text-sm" onClick={() => setFormOpen(true)}>
          {t('Sumar a la espera', 'Add to the waiting list')}
        </Button>
      </header>

      <dl
        aria-live="polite"
        className="mt-6 grid grid-cols-2 border-y border-border-strong lg:grid-cols-4 lg:divide-x lg:divide-border"
      >
        {figures.map((figure) => (
          <div key={figure.label} className="flex flex-col-reverse py-4 lg:px-5 lg:first:pl-0">
            <dt className="mt-1 text-sm text-text-secondary">{figure.label}</dt>
            <dd className="font-mono text-2xl font-medium tabular-nums text-text-primary sm:text-3xl">
              {figure.value ?? <Skeleton className="my-1 h-7 w-12" />}
            </dd>
          </div>
        ))}
      </dl>

      {simulateFailure ? (
        <p className="mt-5 border border-warning/40 bg-warning-surface px-4 py-3 text-sm text-warning">
          {t(
            'Modo de prueba: el servidor va a rechazar todos los cambios. Sacá “fallar=1” de la dirección para salir.',
            'Test mode: the server will reject every change. Remove “fallar=1” from the address to leave.',
          )}
        </p>
      ) : null}
      {failure ? <ErrorState className="mt-5" title={failure} /> : null}

      <div className="mt-8 grid grid-cols-1 items-start gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-label={t('Huecos por cubrir', 'Slots to fill')} className="min-w-0">
          <div className="flex flex-wrap items-end gap-3">
            <Select
              label={t('Servicio', 'Service')}
              className="min-w-0 flex-1 basis-36"
              value={params.get('servicio') ?? ''}
              onChange={(event) =>
                setParams({ servicio: event.target.value, pagina: undefined, hueco: undefined })
              }
            >
              <option value="">{t('Todos', 'All')}</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name}
                </option>
              ))}
            </Select>
            <Select
              label={t('Profesional', 'Professional')}
              className="min-w-0 flex-1 basis-36"
              value={params.get('profesional') ?? ''}
              onChange={(event) =>
                setParams({ profesional: event.target.value, pagina: undefined, hueco: undefined })
              }
            >
              <option value="">{t('Todas', 'All')}</option>
              {professionals.map((professional) => (
                <option key={professional.id} value={professional.id}>
                  {professional.name}
                </option>
              ))}
            </Select>
            <Input
              label={t('Día', 'Day')}
              className="min-w-0 flex-1 basis-36"
              type="date"
              value={params.get('dia') ?? ''}
              onChange={(event) =>
                setParams({ dia: event.target.value, pagina: undefined, hueco: undefined })
              }
            />
            {hasFilters ? (
              <Button
                variant="secondary"
                size="sm"
                className="h-[var(--control-height-md)]"
                onClick={() => setParams(clearedFilters)}
              >
                {t('Limpiar', 'Clear')}
              </Button>
            ) : null}
          </div>

          <div className="mt-4 border border-border bg-surface-solid" aria-busy={gaps.loading}>
            {gaps.error ? (
              <ErrorState
                className="m-4"
                title={localizeAdminActionError(gaps.error, locale)}
                action={
                  <Button variant="secondary" size="sm" tone="danger" onClick={gaps.reload}>
                    {t('Reintentar', 'Try again')}
                  </Button>
                }
              />
            ) : !gaps.data ? (
              <div className="space-y-8 p-5">
                <span className="sr-only">{t('Cargando los huecos', 'Loading open slots')}</span>
                {[0, 1, 2].map((row) => (
                  <div key={row} className="space-y-3">
                    <Skeleton className="h-5 w-1/3" />
                    <Skeleton className="h-9 w-full" />
                  </div>
                ))}
              </div>
            ) : gaps.data.gaps.length === 0 ? (
              <EmptyState
                title={
                  hasFilters
                    ? t('Ningún hueco con esos filtros', 'No open slots match those filters')
                    : t('No hay huecos por cubrir', 'There are no slots to fill')
                }
                description={
                  hasFilters
                    ? undefined
                    : t(
                        'Cuando se cancele un turno de los próximos 30 días, el lugar aparece acá.',
                        'When an appointment in the next 30 days is cancelled, its slot shows up here.',
                      )
                }
              />
            ) : (
              <div className={gaps.loading ? 'opacity-60' : undefined}>
                {groupByDay(gaps.data.gaps).map(({ isoDate, gaps: dayGaps }) => (
                  <section key={isoDate}>
                    <AgendaDayHeading
                      isoDate={isoDate}
                      count={dayGaps.length}
                      countLabel={
                        dayGaps.length === 1
                          ? t('1 hueco', '1 slot')
                          : t(`${dayGaps.length} huecos`, `${dayGaps.length} slots`)
                      }
                      todayIso={businessIsoDate(now)}
                      locale={locale}
                    />
                    <ul className="divide-y divide-border">
                      {dayGaps.map((gap) => (
                        <GapRow
                          key={gap.id}
                          gap={gap}
                          day={gaps.data!.day}
                          candidates={candidatesOf(gap)}
                          now={now}
                          open={gap.id === openId}
                          onToggle={() =>
                            setParams({ hueco: gap.id === openId ? NONE_OPEN : gap.id }, 'replace')
                          }
                          onAssign={(entry) => void assign(gap, entry)}
                          recovery={recoveries.get(gap.id)}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
                <Pager
                  label={t('Páginas de huecos', 'Open slot pages')}
                  page={gaps.data.page}
                  pages={gaps.data.pages}
                  onChange={(page) => setParams({ pagina: String(page), hueco: undefined })}
                />
              </div>
            )}
          </div>
        </section>

        <WaitlistPanel
          search={search}
          onSearch={(value) => setParams({ buscar: value, espera: undefined }, 'replace')}
          data={waitlist.data}
          loading={waitlist.loading}
          error={waitlist.error}
          onRetry={waitlist.reload}
          onPage={(page) => setParams({ espera: String(page) })}
          onRemove={(entry) => void remove(entry)}
          hiddenIds={givenIds}
          now={now}
        />
      </div>

      <WaitlistForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        services={services}
        simulateFailure={simulateFailure}
        onAdded={(entry) => {
          setFormOpen(false);
          showToast({
            tone: 'success',
            message: t(
              `${entry.firstName} quedó en la espera.`,
              `${entry.firstName} is on the waiting list.`,
            ),
          });
          gaps.reload();
          waitlist.reload();
        }}
      />
    </div>
  );
}
