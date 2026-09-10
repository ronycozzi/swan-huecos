import { ManualAppointmentForm } from '@/components/admin/manual-appointment-form';
import { getAllProfessionalsAdmin, getAllServicesAdmin } from '@/lib/queries/admin-catalog';
import { isValidIsoDate, lastSearchParam, toIsoDate } from '@/lib/calendar-range';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Nuevo turno', 'New appointment') };
}

type NuevoTurnoPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NuevoTurnoPage({ searchParams }: NuevoTurnoPageProps) {
  const [params, locale] = await Promise.all([searchParams, getLocalePreference()]);
  const { text: t } = getAdminMessages(locale);
  const date = lastSearchParam(params.date);
  const serviceId = lastSearchParam(params.serviceId);
  const professionalId = lastSearchParam(params.professionalId);
  const [services, professionals] = await Promise.all([
    getAllServicesAdmin(),
    getAllProfessionalsAdmin(),
  ]);

  const activeServices = services.filter((s) => s.active);
  const activeProfessionals = professionals.filter((p) => p.active);

  // Pre-fill from the calendar's current filters when they still point at
  // real, active records — an id from a stale/bookmarked link falls back to
  // the form's own defaults instead of silently binding to nothing.
  const initialServiceId = activeServices.some((s) => s.id === serviceId) ? serviceId : undefined;
  const initialProfessionalId = activeProfessionals.some((p) => p.id === professionalId)
    ? professionalId
    : undefined;

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Nuevo turno', 'New appointment')}
      </h1>
      <p className="mt-1 text-sm text-text-secondary">
        {t(
          'Carga manual — la disponibilidad se calcula igual que en la reserva pública.',
          'Manual entry — availability is calculated just like public booking.',
        )}
      </p>

      <div className="mt-8 max-w-2xl">
        <ManualAppointmentForm
          services={activeServices.map((s) => ({
            id: s.id,
            name: s.name,
            professionalIds: s.professionals.map((p) => p.professionalId),
          }))}
          professionals={activeProfessionals.map((p) => ({ id: p.id, name: p.name }))}
          initialDate={isValidIsoDate(date) ? date : toIsoDate(new Date())}
          initialServiceId={initialServiceId}
          initialProfessionalId={initialProfessionalId}
        />
      </div>
    </div>
  );
}
