import { ServiceForm, EMPTY_SERVICE_FORM } from '@/components/admin/service-form';
import { createService } from '@/lib/actions/admin-services';
import { getAllProfessionalsAdmin } from '@/lib/queries/admin-catalog';

export default async function NuevoServicioPage() {
  const professionals = await getAllProfessionalsAdmin();

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">Nuevo servicio</h1>
      <p className="mt-1 text-sm text-text-secondary">
        Se agrega directamente al catálogo activo salvo que lo dejes desmarcado como inactivo.
      </p>

      <div className="mt-8 max-w-2xl">
        <ServiceForm
          action={createService}
          initial={EMPTY_SERVICE_FORM}
          professionals={professionals}
          submitLabel="Crear servicio"
        />
      </div>
    </div>
  );
}
