import { notFound } from 'next/navigation';

import { ProfessionalForm, type ProfessionalFormValues } from '@/components/admin/professional-form';
import { updateProfessional } from '@/lib/actions/admin-professionals';
import { getProfessionalByIdAdmin, getAllServicesAdmin } from '@/lib/queries/admin-catalog';

type EditProfesionalPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditProfesionalPage({ params }: EditProfesionalPageProps) {
  const { id } = await params;
  const [professional, services] = await Promise.all([
    getProfessionalByIdAdmin(id),
    getAllServicesAdmin(),
  ]);

  if (!professional) notFound();

  const initial: ProfessionalFormValues = {
    name: professional.name,
    specialty: professional.specialty,
    bio: professional.bio,
    image: professional.image,
    active: professional.active,
    visibleOnLanding: professional.visibleOnLanding,
    displayOrder: professional.displayOrder,
    serviceIds: professional.services.map((s) => s.serviceId),
  };

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">Editar profesional</h1>
      <p className="mt-1 text-sm text-text-secondary">{professional.name}</p>

      <div className="mt-8 max-w-2xl">
        <ProfessionalForm
          action={updateProfessional.bind(null, id)}
          initial={initial}
          services={services.map((s) => ({ id: s.id, name: s.name }))}
          submitLabel="Guardar cambios"
        />
      </div>
    </div>
  );
}
