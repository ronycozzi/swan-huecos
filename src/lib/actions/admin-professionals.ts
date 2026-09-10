'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/lib/db';
import { Prisma } from '@/generated/prisma/client';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { uniqueSlug } from '@/lib/slug';
import { isSiteImageReference } from '@/lib/storage/site-images';
import { cleanupReplacedSiteImage } from '@/lib/storage/cleanup-site-image';
import { isValidEntityId } from '@/lib/validation/entity-id';
import { revalidatePublicLanding } from '@/lib/revalidate-public';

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

const MAX_DISPLAY_ORDER = 100_000;
const MAX_NAME_LENGTH = 120;
const MAX_SPECIALTY_LENGTH = 160;
const MAX_BIO_LENGTH = 3000;

class StaleProfessionalEditError extends Error {}

function parseProfessional(formData: FormData): ParsedProfessional | string {
  const name = String(formData.get('name') ?? '').trim();
  if (name.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
  if (name.length > MAX_NAME_LENGTH) return `El nombre no puede superar ${MAX_NAME_LENGTH} caracteres.`;

  const specialty = String(formData.get('specialty') ?? '').trim() || null;
  const bio = String(formData.get('bio') ?? '').trim() || null;
  if (specialty && specialty.length > MAX_SPECIALTY_LENGTH) return 'La especialidad es demasiado larga.';
  if (bio && bio.length > MAX_BIO_LENGTH) return 'La bio es demasiado larga.';
  const image = String(formData.get('image') ?? '').trim() || null;
  // Same shape guard as parseService — see the comment there.
  if (image && !isSiteImageReference(image, 'profesionales')) {
    return 'La imagen tiene una ruta inválida. Subila de nuevo desde el formulario.';
  }
  // Prisma stores this as Int. Normalize crafted fractional form values
  // instead of letting them surface as an unhandled database error.
  const orderRaw = Number(formData.get('displayOrder') ?? 0);
  const displayOrder = Number.isFinite(orderRaw)
    ? Math.max(-MAX_DISPLAY_ORDER, Math.min(MAX_DISPLAY_ORDER, Math.round(orderRaw)))
    : 0;

  return {
    name,
    specialty,
    bio,
    image,
    active: formData.get('active') === 'on',
    visibleOnLanding: formData.get('visibleOnLanding') === 'on',
    displayOrder,
    // Deduped defensively — see the matching comment in admin-services.ts's
    // parseService: a duplicate id would otherwise hit the
    // `professionalService` join table's own unique constraint and surface
    // as a P2002 the catch below could misreport as a name/slug collision.
    serviceIds: [...new Set(formData.getAll('serviceIds').map(String))],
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

  let created;
  try {
    created = await db.professional.create({
      data: {
        ...data,
        slug,
        services: { create: serviceIds.map((serviceId) => ({ serviceId })) },
      },
    });
  } catch (error) {
    // Same narrow uniqueSlug race as admin-services.ts — turn the unique
    // constraint's rejection into a normal form error instead of a 500.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return 'Ya existe una profesional con ese nombre. Probá con otro.';
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return 'Uno de los servicios seleccionados ya no existe. Recargá la página e intentá de nuevo.';
    }
    throw error;
  }

  await logAudit(user.id, 'professional.created', 'Professional', created.id, {
    name: created.name,
  });
  revalidatePath('/admin/profesionales');
  revalidatePublicLanding();
  redirect('/admin/profesionales');
}

export async function updateProfessional(
  id: string,
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();
  // Ver el comentario de updateProfessionalAvailability en admin-schedule.ts.
  if (!isValidEntityId(id)) return 'La profesional no es válida. Recargá la página.';
  const parsed = parseProfessional(formData);
  if (typeof parsed === 'string') return parsed;

  const { serviceIds, ...data } = parsed;

  // Same staleness fix as admin-services.ts's updateService: renaming never
  // touched `slug` before, so it silently drifted from the name. Only
  // regenerate when the name actually changed, excluding this record's own
  // id from the collision check.
  const current = await db.professional.findUnique({
    where: { id },
    select: { name: true, slug: true, image: true, updatedAt: true },
  });
  if (!current) return 'La profesional ya no existe. Recargá la página.';

  // Mismo chequeo de concurrencia optimista que updateService — ver el
  // comentario allá.
  const baseline = String(formData.get('baselineUpdatedAt') ?? '');
  if (!baseline || current.updatedAt.toISOString() !== baseline) {
    return 'Otra persona editó esta profesional mientras tenías el formulario abierto. Recargá la página para ver la versión actual y volvé a aplicar tus cambios.';
  }
  const slug =
    current.name !== parsed.name
      ? await uniqueSlug(
          parsed.name,
          async (candidate) =>
            (await db.professional.count({ where: { slug: candidate, NOT: { id } } })) > 0,
        )
      : undefined;

  try {
    await db.$transaction(async (tx) => {
      const updated = await tx.professional.updateMany({
        where: { id, updatedAt: current.updatedAt },
        data: { ...data, ...(slug ? { slug } : {}) },
      });
      if (updated.count === 0) throw new StaleProfessionalEditError();

      await tx.professionalService.deleteMany({ where: { professionalId: id } });
      await tx.professionalService.createMany({
        data: serviceIds.map((serviceId) => ({ professionalId: id, serviceId })),
      });
    });
  } catch (error) {
    if (error instanceof StaleProfessionalEditError) {
      return 'Otra persona editó esta profesional mientras tenías el formulario abierto. Recargá la página para ver la versión actual y volvé a aplicar tus cambios.';
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return 'Ya existe una profesional con ese nombre. Probá con otro.';
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return 'Uno de los servicios seleccionados ya no existe. Recargá la página e intentá de nuevo.';
    }
    throw error;
  }

  if (current.image && current.image !== parsed.image) {
    await cleanupReplacedSiteImage(user.id, current.image);
  }

  await logAudit(user.id, 'professional.updated', 'Professional', id, { name: parsed.name });
  revalidatePath('/admin/profesionales');
  revalidatePublicLanding();
  redirect('/admin/profesionales');
}

export async function toggleProfessionalActive(id: string, nextActive: boolean) {
  const user = await requireAdmin();
  if (!isValidEntityId(id) || typeof nextActive !== 'boolean') return;
  await db.professional.update({ where: { id }, data: { active: nextActive } });
  await logAudit(
    user.id,
    nextActive ? 'professional.activated' : 'professional.deactivated',
    'Professional',
    id,
  );
  revalidatePath('/admin/profesionales');
  revalidatePublicLanding();
}

export async function toggleProfessionalVisible(id: string, nextVisible: boolean) {
  const user = await requireAdmin();
  if (!isValidEntityId(id) || typeof nextVisible !== 'boolean') return;
  await db.professional.update({ where: { id }, data: { visibleOnLanding: nextVisible } });
  await logAudit(
    user.id,
    nextVisible ? 'professional.shown' : 'professional.hidden',
    'Professional',
    id,
  );
  revalidatePath('/admin/profesionales');
  revalidatePublicLanding();
}
