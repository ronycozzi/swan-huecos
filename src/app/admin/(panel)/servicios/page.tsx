import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableHead,
  TableHeadCell,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { ServiceRowActions } from '@/components/admin/service-row-actions';
import {
  getAllServicesAdmin,
  getFutureAppointmentCountsByService,
} from '@/lib/queries/admin-catalog';
import { formatDuration, formatPrice } from '@/lib/format';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Servicios', 'Services') };
}

export default async function AdminServiciosPage() {
  const [services, futureCounts, locale] = await Promise.all([
    getAllServicesAdmin(),
    getFutureAppointmentCountsByService(),
    getLocalePreference(),
  ]);
  const { text: t } = getAdminMessages(locale);

  /**
   * An active service with nobody able to perform it is invisible on the
   * landing (lib/queries/catalog.ts filters it out) because the booking
   * engine could never produce a single slot for it. Without saying so
   * here, "Activo" would be a straight-up lie in the one place the owner
   * looks to find out why their new service isn't showing up.
   */
  const unstaffed = new Set(
    services
      .filter((s) => s.active && !s.professionals.some((ps) => ps.professional.active))
      .map((s) => s.id),
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-text-primary">
            {t('Servicios', 'Services')}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {services.length === 1
              ? t('1 servicio en el catálogo.', '1 service in the catalog.')
              : t(
                  `${services.length} servicios en el catálogo.`,
                  `${services.length} services in the catalog.`,
                )}
          </p>
        </div>
        <Button href="/admin/servicios/nuevo" variant="primary">
          {t('Nuevo servicio', 'New service')}
        </Button>
      </div>

      <div className="mt-6">
        {services.length === 0 ? (
          <div className="border border-border bg-surface-solid">
            <EmptyState
              title={t('Todavía no hay servicios', 'There are no services yet')}
              description={t(
                'Creá el primero para que aparezca en la landing y en el flujo de reserva.',
                'Create the first one so it appears on the landing page and in booking.',
              )}
            />
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border border border-border bg-surface-solid lg:hidden">
              {services.map((service) => (
                <li key={service.id} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[0.625rem] tabular-nums text-text-secondary/60">
                        {t('Orden', 'Order')} {service.displayOrder}
                      </p>
                      <Link
                        href={`/admin/servicios/${service.id}`}
                        className="font-medium text-text-primary hover:text-champagne-dark"
                      >
                        {service.name}
                      </Link>
                      <p className="mt-0.5 text-sm text-text-secondary">
                        {service.category} · {formatDuration(service.durationMinutes, locale)}
                        {service.price != null ? (
                          <>
                            {' · '}
                            <span className="font-mono tabular-nums text-wine">
                              {formatPrice(service.price, locale)}
                            </span>
                            {!service.priceVisible ? (
                              <span className="text-text-secondary/70">
                                {' '}
                                {t('(oculto en presupuesto)', '(hidden in quote)')}
                              </span>
                            ) : null}
                          </>
                        ) : null}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Badge tone={service.active ? 'success' : 'neutral'}>
                        {service.active ? t('Activo', 'Active') : t('Inactivo', 'Inactive')}
                      </Badge>
                      {service.featured ? (
                        <Badge tone="warning">{t('Destacado', 'Featured')}</Badge>
                      ) : null}
                    </div>
                  </div>
                  {unstaffed.has(service.id) ? (
                    <p className="border border-danger/30 bg-danger-surface px-3 py-2 text-xs leading-relaxed text-danger">
                      {t(
                        'Sin profesionales asignadas: no se puede reservar y no aparece en la web. Asigná al menos una desde ',
                        'No professionals are assigned: it cannot be booked and does not appear on the website. Assign at least one from ',
                      )}
                      <Link href={`/admin/servicios/${service.id}`} className="underline">
                        {t('el servicio', 'the service')}
                      </Link>{' '}
                      {t('o desde Profesionales.', 'or from Professionals.')}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-start gap-2">
                    <ServiceRowActions
                      serviceId={service.id}
                      active={service.active}
                      featured={service.featured}
                      futureAppointmentCount={futureCounts[service.id] ?? 0}
                    />
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden lg:block">
              <Table>
                <TableHead>
                  <TableHeadCell>{t('Orden', 'Order')}</TableHeadCell>
                  <TableHeadCell>{t('Servicio', 'Service')}</TableHeadCell>
                  <TableHeadCell>{t('Categoría', 'Category')}</TableHeadCell>
                  <TableHeadCell>{t('Duración', 'Duration')}</TableHeadCell>
                  <TableHeadCell>{t('Precio', 'Price')}</TableHeadCell>
                  <TableHeadCell>{t('Estado', 'Status')}</TableHeadCell>
                  <TableHeadCell>{t('Acciones', 'Actions')}</TableHeadCell>
                </TableHead>
                <TableBody>
                  {services.map((service) => (
                    <TableRow key={service.id}>
                      <TableCell className="font-mono tabular-nums text-text-secondary">
                        {service.displayOrder}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/admin/servicios/${service.id}`}
                          className="font-medium text-text-primary hover:text-champagne-dark"
                        >
                          {service.name}
                        </Link>
                        {service.featured ? (
                          <Badge tone="warning" className="ml-2">
                            {t('Destacado', 'Featured')}
                          </Badge>
                        ) : null}
                        {unstaffed.has(service.id) ? (
                          <p className="mt-1 max-w-[34ch] text-xs leading-relaxed text-danger">
                            {t(
                              'No se puede reservar y no aparece en la web: asigná al menos una profesional.',
                              'It cannot be booked and does not appear on the website: assign at least one professional.',
                            )}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-text-secondary">{service.category}</TableCell>
                      <TableCell className="text-text-secondary">
                        {formatDuration(service.durationMinutes, locale)}
                      </TableCell>
                      {/* Gated on `price`, NOT on `priceVisible`.
                          `priceVisible` decides what the PUBLIC quote shows;
                          it is not a reason to hide the salon's own prices
                          from the salon. Gating on it here rendered a column
                          of dashes for every service — the owner could not
                          review her own price list without opening each
                          service one by one, and a full column of "—" reads
                          as "los precios no funcionan". */}
                      <TableCell className="font-mono tabular-nums text-text-secondary">
                        {service.price != null ? (
                          <>
                            {formatPrice(service.price, locale)}
                            {!service.priceVisible ? (
                              <span className="ml-1.5 font-body text-[0.6875rem] uppercase tracking-[0.08em] text-text-secondary/70">
                                {t('oculto en presupuesto', 'hidden in quote')}
                              </span>
                            ) : null}
                          </>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge tone={service.active ? 'success' : 'neutral'}>
                            {service.active ? t('Activo', 'Active') : t('Inactivo', 'Inactive')}
                          </Badge>
                          {unstaffed.has(service.id) ? (
                            <Badge tone="danger">
                              {t('Sin profesionales', 'No professionals')}
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <ServiceRowActions
                          serviceId={service.id}
                          active={service.active}
                          featured={service.featured}
                          futureAppointmentCount={futureCounts[service.id] ?? 0}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
