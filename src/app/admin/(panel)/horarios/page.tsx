import type { Metadata } from 'next';
import { BusinessHoursForm } from '@/components/admin/business-hours-form';
import { ProfessionalAvailabilityForm } from '@/components/admin/professional-availability-form';
import { ProfessionalScheduleSelector } from '@/components/admin/professional-schedule-selector';
import { ExceptionsPanel } from '@/components/admin/exceptions-panel';
import { AvailabilityPreview } from '@/components/admin/availability-preview';
import { EmptyState } from '@/components/ui/empty-state';
import {
  getAllBusinessHours,
  getProfessionalAvailabilityFor,
  getAvailabilityExceptions,
  getStaffedWeekdays,
} from '@/lib/queries/admin-schedule';
import { getAllProfessionalsAdmin, getAllServicesAdmin } from '@/lib/queries/admin-catalog';
import { lastSearchParam } from '@/lib/calendar-range';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Horarios', 'Hours') };
}

type HorariosPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminHorariosPage({ searchParams }: HorariosPageProps) {
  const [params, locale] = await Promise.all([searchParams, getLocalePreference()]);
  const { text: t } = getAdminMessages(locale);
  const profesional = lastSearchParam(params.profesional);
  const [businessHours, professionals, services, exceptions, staffedWeekdays] = await Promise.all([
    getAllBusinessHours(),
    getAllProfessionalsAdmin(),
    getAllServicesAdmin(),
    getAvailabilityExceptions(),
    getStaffedWeekdays(),
  ]);

  const activeProfessionals = professionals.filter((p) => p.active);
  const selectedProfessionalId =
    (profesional && activeProfessionals.some((p) => p.id === profesional) ? profesional : null) ??
    activeProfessionals[0]?.id ??
    '';
  const professionalAvailability = selectedProfessionalId
    ? await getProfessionalAvailabilityFor(selectedProfessionalId)
    : [];

  const professionalOptions = activeProfessionals.map((p) => ({ id: p.id, name: p.name }));
  // professionalIds travels with each service so the preview can narrow its
  // professional dropdown the same way the public booking flow does —
  // otherwise picking a professional who doesn't perform the selected
  // service returns zero slots and reads as "the schedule is broken".
  const serviceOptions = services
    .filter((s) => s.active)
    .map((s) => ({
      id: s.id,
      name: s.name,
      professionalIds: s.professionals.map((ps) => ps.professionalId),
    }));

  return (
    <div className="flex flex-col gap-16">
      <div>
        <h1 className="font-display text-2xl font-medium text-text-primary">
          {t('Horarios', 'Hours')}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-text-secondary">
          {t(
            'Horario general, disponibilidad por profesional y excepciones. Los cambios impactan de inmediato en la disponibilidad real que ve una clienta al reservar.',
            'General hours, availability by professional, and exceptions. Changes immediately affect the real availability clients see when booking.',
          )}
        </p>
      </div>

      <section>
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Horario general del negocio', 'Business hours')}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {t(
            'Días y horario en que la estética está abierta.',
            'Days and hours when the studio is open.',
          )}
        </p>
        <div className="mt-6 max-w-2xl">
          <BusinessHoursForm initial={businessHours} />
        </div>
      </section>

      <section>
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Disponibilidad por profesional', 'Availability by professional')}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {t(
            'Horario habitual de cada profesional, dentro del horario general.',
            'Each professional’s usual schedule, within the general business hours.',
          )}
        </p>
        {professionalOptions.length === 0 ? (
          <div className="mt-6 border border-border bg-surface-solid">
            <EmptyState
              title={t(
                'No hay profesionales activas todavía',
                'There are no active professionals yet',
              )}
            />
          </div>
        ) : (
          <div className="mt-6 flex max-w-2xl flex-col gap-6">
            <ProfessionalScheduleSelector
              professionals={professionalOptions}
              selectedId={selectedProfessionalId}
            />
            <ProfessionalAvailabilityForm
              key={selectedProfessionalId}
              professionalId={selectedProfessionalId}
              initial={professionalAvailability}
            />
          </div>
        )}
      </section>

      <section>
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Excepciones', 'Exceptions')}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {t(
            'Feriados, vacaciones o bloqueos puntuales — para todo el negocio o para una profesional específica.',
            'Holidays, vacations, or one-off blocks — for the whole business or a specific professional.',
          )}
        </p>
        <div className="mt-6">
          <ExceptionsPanel
            exceptions={exceptions}
            professionals={professionalOptions}
            staffedWeekdays={staffedWeekdays}
          />
        </div>
      </section>

      <section>
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Vista previa de disponibilidad pública', 'Public availability preview')}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {t(
            'El mismo cálculo que ve una clienta al reservar — usalo para confirmar que los cambios de arriba se reflejan correctamente.',
            'The same calculation a client sees when booking — use it to confirm the changes above are reflected correctly.',
          )}
        </p>
        <div className="mt-6 max-w-2xl">
          <AvailabilityPreview services={serviceOptions} professionals={professionalOptions} />
        </div>
      </section>
    </div>
  );
}
