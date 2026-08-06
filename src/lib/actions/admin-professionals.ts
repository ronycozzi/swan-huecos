'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { uniqueSlug } from '@/lib/slug';

type ParsedProfessional = {
  name: string;
  specialty: string | null;
  bio: string | null;
  image: string | null;
  active: boolean;
  visibleOnLanding: boolean;
  displayOrder: number;
  serviceIds: string[];
};

function parseProfessional(formData: FormData): ParsedProfessional | string {
  const name = String(formData.get('name') ?? '').trim();
  if (name.length < 2) return 'El nombre debe tener al menos 2 caracteres.';

  const specialty = String(formData.get('specialty') ?? '').trim() || null;
  const bio = String(formData.get('bio') ?? '').trim() || null;
  const image = String(formData.get('image') ?? '').trim() || null;
  const displayOrder = Number(formData.get('displayOrder') ?? 0) || 0;

  return {
    name,
    specialty,
    bio,
    image,
    active: formData.get('active') === 'on',
    visibleOnLanding: formData.get('visibleOnLanding') === 'on',
    displayOrder,
    serviceIds: formData.getAll('serviceIds').map(String),
  };
}

export async function createProfessional(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();
  const parsed = parseProfessional(formData);
  if (typeof parsed === 'string') return parsed;

  const slug = await uniqueSlug(
    parsed.name,
    async (candidate) => (await db.professional.count({ where: { slug: candidate } })) > 0,
  );

  const { serviceIds, ...data } = parsed;

  const created = await db.professional.create({
    data: {
      ...data,
      slug,
      services: { create: serviceIds.map((serviceId) => ({ serviceId })) },
    },
  });

  await logAudit(user.id, 'professional.created', 'Professional', created.id, {
    name: created.name,
  });
  revalidatePath('/admin/profesionales');
  revalidatePath('/');
  redirect('/admin/profesionales');
}

export async function updateProfessional(
  id: string,
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();
  const parsed = parseProfessional(formData);
  if (typeof parsed === 'string') return parsed;

  const { serviceIds, ...data } = parsed;

  await db.$transaction([
    db.professional.update({ where: { id }, data }),
    db.professionalService.deleteMany({ where: { professionalId: id } }),
    db.professionalService.createMany({
      data: serviceIds.map((serviceId) => ({ professionalId: id, serviceId })),
    }),
  ]);

  await logAudit(user.id, 'professional.updated', 'Professional', id, { name: parsed.name });
  revalidatePath('/admin/profesionales');
  revalidatePath('/');
  redirect('/admin/profesionales');
}

export async function toggleProfessionalActive(id: string, nextActive: boolean) {
  const user = await requireAdmin();
  await db.professional.update({ where: { id }, data: { active: nextActive } });
  await logAudit(
    user.id,
    nextActive ? 'professional.activated' : 'professional.deactivated',
    'Professional',
    id,
  );
  revalidatePath('/admin/profesionales');
  revalidatePath('/');
}

export async function toggleProfessionalVisible(id: string, nextVisible: boolean) {
  const user = await requireAdmin();
  await db.professional.update({ where: { id }, data: { visibleOnLanding: nextVisible } });
  await logAudit(
    user.id,
    nextVisible ? 'professional.shown' : 'professional.hidden',
    'Professional',
    id,
  );
  revalidatePath('/admin/profesionales');
  revalidatePath('/');
}
