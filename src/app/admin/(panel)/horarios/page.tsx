import { BusinessHoursForm } from '@/components/admin/business-hours-form';
import { ProfessionalAvailabilityForm } from '@/components/admin/professional-availability-form';
import { ProfessionalScheduleSelector } from '@/components/admin/professional-schedule-selector';
import { ExceptionsPanel } from '@/components/admin/exceptions-panel';
import { AvailabilityPreview } from '@/components/admin/availability-preview';
import {
  getAllBusinessHours,
  getProfessionalAvailabilityFor,
  getAvailabilityExceptions,
} from '@/lib/queries/admin-schedule';
import { getAllProfessionalsAdmin, getAllServicesAdmin } from '@/lib/queries/admin-catalog';

export const dynamic = 'force-dynamic';

type HorariosPageProps = {
  searchParams: Promise<{ profesional?: string }>;
};

export default async function AdminHorariosPage({ searchParams }: HorariosPageProps) {
  const { profesional } = await searchParams;
  const [businessHours, professionals, services, exceptions] = await Promise.all([
    getAllBusinessHours(),
    getAllProfessionalsAdmin(),
    getAllServicesAdmin(),
    getAvailabilityExceptions(),
  ]);

  const activeProfessionals = professionals.filter((p) => p.active);
  const selectedProfessionalId = profesional || activeProfessionals[0]?.id || '';
  const professionalAvailability = selectedProfessionalId
    ? await getProfessionalAvailabilityFor(selectedProfessionalId)
    : [];

  const professionalOptions = activeProfessionals.map((p) => ({ id: p.id, name: p.name }));
  const serviceOptions = services.filter((s) => s.active).map((s) => ({ id: s.id, name: s.name }));

  return (
    <div className="flex flex-col gap-16">
      <div>
        <h1 className="font-display text-2xl font-medium text-text-primary">Horarios</h1>
        <p className="mt-1 max-w-2xl text-sm text-text-secondary">
          Horario general, disponibilidad por profesional y excepciones. Los cambios impactan de
          inmediato en la disponibilidad real que ve una clienta al reservar.
        </p>
      </div>

      <section>
        <h2 className="font-display text-xl font-medium text-text-primary">
          Horario general del negocio
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Días y horario en que la estética está abierta.
        </p>
        <div className="mt-6 max-w-2xl">
          <BusinessHoursForm initial={businessHours} />
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl font-medium text-text-primary">
          Disponibilidad por profesional
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Horario habitual de cada profesional, dentro del horario general.
        </p>
        {professionalOptions.length === 0 ? (
          <p className="mt-6 text-sm text-text-secondary">
            No hay profesionales activas todavía.
          </p>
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
        <h2 className="font-display text-xl font-medium text-text-primary">Excepciones</h2>
        <p className="mt-1 text-sm text-text-secondary">
          Feriados, vacaciones o bloqueos puntuales — para todo el negocio o para una profesional
          específica.
        </p>
        <div className="mt-6">
          <ExceptionsPanel exceptions={exceptions} professionals={professionalOptions} />
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl font-medium text-text-primary">
          Vista previa de disponibilidad pública
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          El mismo cálculo que ve una clienta al reservar — usalo para confirmar que los cambios de
          arriba se reflejan correctamente.
        </p>
        <div className="mt-6 max-w-2xl">
          <AvailabilityPreview services={serviceOptions} professionals={professionalOptions} />
        </div>
      </section>
    </div>
  );
}
