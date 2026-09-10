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
import { ProfessionalRowActions } from '@/components/admin/professional-row-actions';
import {
  getAllProfessionalsAdmin,
  getFutureAppointmentCountsByProfessional,
} from '@/lib/queries/admin-catalog';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Profesionales', 'Professionals') };
}

export default async function AdminProfesionalesPage() {
  const [professionals, futureCounts, locale] = await Promise.all([
    getAllProfessionalsAdmin(),
    getFutureAppointmentCountsByProfessional(),
    getLocalePreference(),
  ]);
  const { text: t } = getAdminMessages(locale);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-text-primary">
            {t('Profesionales', 'Professionals')}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {professionals.length === 1
              ? t('1 profesional en el equipo.', '1 professional on the team.')
              : t(
                  `${professionals.length} profesionales en el equipo.`,
                  `${professionals.length} professionals on the team.`,
                )}
          </p>
        </div>
        <Button href="/admin/profesionales/nuevo" variant="primary">
          {t('Nueva profesional', 'New professional')}
        </Button>
      </div>

      <div className="mt-6">
        {professionals.length === 0 ? (
          <div className="border border-border bg-surface-solid">
            <EmptyState
              title={t('Todavía no hay profesionales', 'There are no professionals yet')}
              description={t(
                'Creá la primera para poder asignarla a servicios y horarios.',
                'Create the first one to assign services and hours.',
              )}
            />
          </div>
        ) : (
          <>
            {/* Table needs 720px+ to stay readable (Table itself scrolls
                horizontally below that) — same stacked-card mobile layout
                already proven on Servicios/Reservas/Dashboard. */}
            <ul className="divide-y divide-border border border-border bg-surface-solid lg:hidden">
              {professionals.map((professional) => (
                <li key={professional.id} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[0.625rem] tabular-nums text-text-secondary/60">
                        {t('Orden', 'Order')} {professional.displayOrder}
                      </p>
                      <Link
                        href={`/admin/profesionales/${professional.id}`}
                        className="font-medium text-text-primary hover:text-champagne-dark"
                      >
                        {professional.name}
                      </Link>
                      <p className="mt-0.5 text-sm text-text-secondary">
                        {professional.specialty ?? '—'}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Badge tone={professional.active ? 'success' : 'neutral'}>
                        {professional.active ? t('Activa', 'Active') : t('Inactiva', 'Inactive')}
                      </Badge>
                      <Badge tone={professional.visibleOnLanding ? 'success' : 'neutral'}>
                        {professional.visibleOnLanding
                          ? t('Visible', 'Visible')
                          : t('Oculta', 'Hidden')}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    <ProfessionalRowActions
                      professionalId={professional.id}
                      active={professional.active}
                      visibleOnLanding={professional.visibleOnLanding}
                      futureAppointmentCount={futureCounts[professional.id] ?? 0}
                    />
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden lg:block">
              <Table>
                <TableHead>
                  <TableHeadCell>{t('Orden', 'Order')}</TableHeadCell>
                  <TableHeadCell>{t('Nombre', 'Name')}</TableHeadCell>
                  <TableHeadCell>{t('Especialidad', 'Specialty')}</TableHeadCell>
                  <TableHeadCell>{t('Landing', 'Landing')}</TableHeadCell>
                  <TableHeadCell>{t('Estado', 'Status')}</TableHeadCell>
                  <TableHeadCell>{t('Acciones', 'Actions')}</TableHeadCell>
                </TableHead>
                <TableBody>
                  {professionals.map((professional) => (
                    <TableRow key={professional.id}>
                      <TableCell className="font-mono tabular-nums text-text-secondary">
                        {professional.displayOrder}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/admin/profesionales/${professional.id}`}
                          className="font-medium text-text-primary hover:text-champagne-dark"
                        >
                          {professional.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-text-secondary">
                        {professional.specialty ?? '—'}
                      </TableCell>
                      <TableCell>
                        <Badge tone={professional.visibleOnLanding ? 'success' : 'neutral'}>
                          {professional.visibleOnLanding
                            ? t('Visible', 'Visible')
                            : t('Oculta', 'Hidden')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge tone={professional.active ? 'success' : 'neutral'}>
                          {professional.active ? t('Activa', 'Active') : t('Inactiva', 'Inactive')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <ProfessionalRowActions
                          professionalId={professional.id}
                          active={professional.active}
                          visibleOnLanding={professional.visibleOnLanding}
                          futureAppointmentCount={futureCounts[professional.id] ?? 0}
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
