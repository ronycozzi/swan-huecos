'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { uniqueSlug } from '@/lib/slug';

type ParsedService = {
  name: string;
  category: string;
  shortDescription: string;
  fullDescription: string;
  benefits: string[];
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  price: number | null;
  priceVisible: boolean;
  mode: 'individual' | 'group';
  capacity: number | null;
  confirmationMode: 'automatic' | 'manual';
  active: boolean;
  featured: boolean;
  image: string | null;
  displayOrder: number;
  professionalIds: string[];
};

function parseService(formData: FormData): ParsedService | string {
  const name = String(formData.get('name') ?? '').trim();
  const category = String(formData.get('category') ?? '').trim();
  const shortDescription = String(formData.get('shortDescription') ?? '').trim();
  const fullDescription = String(formData.get('fullDescription') ?? '').trim();
  const durationMinutes = Number(formData.get('durationMinutes'));
  const mode = formData.get('mode') === 'group' ? 'group' : 'individual';
  const confirmationMode = formData.get('confirmationMode') === 'manual' ? 'manual' : 'automatic';

  if (name.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
  if (!category) return 'La categoría es obligatoria.';
  if (!shortDescription) return 'La descripción corta es obligatoria.';
  if (!fullDescription) return 'La descripción completa es obligatoria.';
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    return 'La duración debe ser un número mayor a 0.';
  }

  const capacityRaw = formData.get('capacity');
  const capacity = mode === 'group' ? Number(capacityRaw) : null;
  if (mode === 'group' && (!Number.isFinite(capacity) || (capacity ?? 0) <= 0)) {
    return 'El cupo es obligatorio para servicios grupales y debe ser mayor a 0.';
  }

  const priceRaw = String(formData.get('price') ?? '').trim();
  const price = priceRaw === '' ? null : Number(priceRaw);
  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    return 'El precio debe ser un número válido.';
  }

  const bufferBeforeMinutes = Number(formData.get('bufferBeforeMinutes') ?? 0) || 0;
  const bufferAfterMinutes = Number(formData.get('bufferAfterMinutes') ?? 0) || 0;
  const displayOrder = Number(formData.get('displayOrder') ?? 0) || 0;
  const image = String(formData.get('image') ?? '').trim() || null;

  const benefits = String(formData.get('benefits') ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    name,
    category,
    shortDescription,
    fullDescription,
    benefits,
    durationMinutes,
    bufferBeforeMinutes,
    bufferAfterMinutes,
    price,
    priceVisible: formData.get('priceVisible') === 'on',
    mode,
    capacity,
    confirmationMode,
    active: formData.get('active') === 'on',
    featured: formData.get('featured') === 'on',
    image,
    displayOrder,
    professionalIds: formData.getAll('professionalIds').map(String),
  };
}

export async function createService(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();
  const parsed = parseService(formData);
  if (typeof parsed === 'string') return parsed;

  const slug = await uniqueSlug(
    parsed.name,
    async (candidate) => (await db.service.count({ where: { slug: candidate } })) > 0,
  );

  const { professionalIds, ...data } = parsed;

  const created = await db.service.create({
    data: {
      ...data,
      slug,
      professionals: { create: professionalIds.map((professionalId) => ({ professionalId })) },
    },
  });

  await logAudit(user.id, 'service.created', 'Service', created.id, { name: created.name });
  revalidatePath('/admin/servicios');
  revalidatePath('/');
  redirect('/admin/servicios');
}

export async function updateService(
  id: string,
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();
  const parsed = parseService(formData);
  if (typeof parsed === 'string') return parsed;

  const { professionalIds, ...data } = parsed;

  await db.$transaction([
    db.service.update({ where: { id }, data }),
    db.professionalService.deleteMany({ where: { serviceId: id } }),
    db.professionalService.createMany({
      data: professionalIds.map((professionalId) => ({ professionalId, serviceId: id })),
    }),
  ]);

  await logAudit(user.id, 'service.updated', 'Service', id, { name: parsed.name });
  revalidatePath('/admin/servicios');
  revalidatePath('/');
  redirect('/admin/servicios');
}

export async function toggleServiceActive(id: string, nextActive: boolean) {
  const user = await requireAdmin();
  await db.service.update({ where: { id }, data: { active: nextActive } });
  await logAudit(user.id, nextActive ? 'service.activated' : 'service.deactivated', 'Service', id);
  revalidatePath('/admin/servicios');
  revalidatePath('/');
}

export async function toggleServiceFeatured(id: string, nextFeatured: boolean) {
  const user = await requireAdmin();
  await db.service.update({ where: { id }, data: { featured: nextFeatured } });
  await logAudit(
    user.id,
    nextFeatured ? 'service.featured' : 'service.unfeatured',
    'Service',
    id,
  );
  revalidatePath('/admin/servicios');
  revalidatePath('/');
}
