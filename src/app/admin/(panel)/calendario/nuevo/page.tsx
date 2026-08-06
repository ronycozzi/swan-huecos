import { ManualAppointmentForm } from '@/components/admin/manual-appointment-form';
import { getAllProfessionalsAdmin, getAllServicesAdmin } from '@/lib/queries/admin-catalog';
import { toIsoDate } from '@/lib/calendar-range';

type NuevoTurnoPageProps = {
  searchParams: Promise<{ date?: string }>;
};

export default async function NuevoTurnoPage({ searchParams }: NuevoTurnoPageProps) {
  const { date } = await searchParams;
  const [services, professionals] = await Promise.all([
    getAllServicesAdmin(),
    getAllProfessionalsAdmin(),
  ]);

  const activeServices = services.filter((s) => s.active);
  const activeProfessionals = professionals.filter((p) => p.active);

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">Nuevo turno</h1>
      <p className="mt-1 text-sm text-text-secondary">
        Carga manual — la disponibilidad se calcula igual que en la reserva pública.
      </p>

      <div className="mt-8 max-w-2xl">
        <ManualAppointmentForm
          services={activeServices.map((s) => ({ id: s.id, name: s.name }))}
          professionals={activeProfessionals.map((p) => ({ id: p.id, name: p.name }))}
          initialDate={date ?? toIsoDate(new Date())}
        />
      </div>
    </div>
  );
}
