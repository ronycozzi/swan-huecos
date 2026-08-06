import { notFound } from 'next/navigation';

import { ServiceForm, type ServiceFormValues } from '@/components/admin/service-form';
import { updateService } from '@/lib/actions/admin-services';
import { getServiceByIdAdmin, getAllProfessionalsAdmin } from '@/lib/queries/admin-catalog';

type EditServicioPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditServicioPage({ params }: EditServicioPageProps) {
  const { id } = await params;
  const [service, professionals] = await Promise.all([
    getServiceByIdAdmin(id),
    getAllProfessionalsAdmin(),
  ]);

  if (!service) notFound();

  const initial: ServiceFormValues = {
    name: service.name,
    category: service.category,
    shortDescription: service.shortDescription,
    fullDescription: service.fullDescription,
    benefits: service.benefits,
    durationMinutes: service.durationMinutes,
    bufferBeforeMinutes: service.bufferBeforeMinutes,
    bufferAfterMinutes: service.bufferAfterMinutes,
    price: service.price ? Number(service.price) : null,
    priceVisible: service.priceVisible,
    mode: service.mode,
    capacity: service.capacity,
    confirmationMode: service.confirmationMode,
    active: service.active,
    featured: service.featured,
    image: service.image,
    displayOrder: service.displayOrder,
    professionalIds: service.professionals.map((p) => p.professionalId),
  };

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">Editar servicio</h1>
      <p className="mt-1 text-sm text-text-secondary">{service.name}</p>

      <div className="mt-8 max-w-2xl">
        <ServiceForm
          action={updateService.bind(null, id)}
          initial={initial}
          professionals={professionals}
          submitLabel="Guardar cambios"
        />
      </div>
    </div>
  );
}
