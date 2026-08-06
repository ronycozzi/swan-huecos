import { ProfessionalForm, EMPTY_PROFESSIONAL_FORM } from '@/components/admin/professional-form';
import { createProfessional } from '@/lib/actions/admin-professionals';
import { getAllServicesAdmin } from '@/lib/queries/admin-catalog';

export default async function NuevaProfesionalPage() {
  const services = await getAllServicesAdmin();

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">Nueva profesional</h1>
      <p className="mt-1 text-sm text-text-secondary">
        Se agrega directamente al equipo activo salvo que la dejes desmarcada como inactiva.
      </p>

      <div className="mt-8 max-w-2xl">
        <ProfessionalForm
          action={createProfessional}
          initial={EMPTY_PROFESSIONAL_FORM}
          services={services.map((s) => ({ id: s.id, name: s.name }))}
          submitLabel="Crear profesional"
        />
      </div>
    </div>
  );
}
