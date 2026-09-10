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

const MAX_DISPLAY_ORDER = 100_000;
const MAX_NAME_LENGTH = 120;
const MAX_CATEGORY_LENGTH = 80;
const MAX_SHORT_DESCRIPTION_LENGTH = 400;
const MAX_FULL_DESCRIPTION_LENGTH = 4000;
const MAX_BENEFITS = 30;
const MAX_BENEFIT_LENGTH = 300;

class StaleServiceEditError extends Error {}

function parseService(formData: FormData): ParsedService | string {
  const name = String(formData.get('name') ?? '').trim();
  const category = String(formData.get('category') ?? '').trim();
  const shortDescription = String(formData.get('shortDescription') ?? '').trim();
  const fullDescription = String(formData.get('fullDescription') ?? '').trim();
  const durationMinutes = Number(formData.get('durationMinutes'));
  const mode = formData.get('mode') === 'group' ? 'group' : 'individual';
  const confirmationMode = formData.get('confirmationMode') === 'manual' ? 'manual' : 'automatic';

  if (name.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
  if (name.length > MAX_NAME_LENGTH) return `El nombre no puede superar ${MAX_NAME_LENGTH} caracteres.`;
  if (!category) return 'La categoría es obligatoria.';
  if (category.length > MAX_CATEGORY_LENGTH) return `La categoría no puede superar ${MAX_CATEGORY_LENGTH} caracteres.`;
  if (!shortDescription) return 'La descripción corta es obligatoria.';
  if (shortDescription.length > MAX_SHORT_DESCRIPTION_LENGTH) return 'La descripción corta es demasiado larga.';
  if (!fullDescription) return 'La descripción completa es obligatoria.';
  if (fullDescription.length > MAX_FULL_DESCRIPTION_LENGTH) return 'La descripción completa es demasiado larga.';
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0 || durationMinutes > 24 * 60) {
    // Integer, not just finite: the column is an Int, so a float slipped
    // past both guards and failed at Prisma as an unhandled 500 rather
    // than a normal form error.
    return 'La duración debe ser un número entero de entre 1 y 1440 minutos.';
  }

  const capacityRaw = formData.get('capacity');
  const capacity = mode === 'group' ? Number(capacityRaw) : null;
  // isInteger, for the same reason durationMinutes uses it nine lines up —
  // `capacity` is an Int column, so a `8.5` from a crafted POST cleared a
  // finite-only check and blew up inside Prisma as a 500.
  if (
    mode === 'group' &&
    (!Number.isInteger(capacity) || (capacity ?? 0) <= 0 || (capacity ?? 0) > 1000)
  ) {
    return 'El cupo debe ser un número entero de entre 1 y 1000 personas.';
  }

  const priceRaw = String(formData.get('price') ?? '').trim();
  const price = priceRaw === '' ? null : Number(priceRaw);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 99_999_999.99)) {
    return 'El precio debe ser un número válido entre 0 y 99.999.999,99.';
  }

  // `|| 0` alone only catches NaN/empty — it doesn't stop a negative number
  // (`Number(-30) || 0` is `-30`), so a direct POST bypassing the client's
  // `min={0}` could still shrink/extend the booked window unpredictably.
  // Rounded, not just clamped: these three are Int columns too, and a
  // fractional buffer reached Prisma unhandled the same way `capacity` did.
  const beforeRaw = Number(formData.get('bufferBeforeMinutes') ?? 0);
  const afterRaw = Number(formData.get('bufferAfterMinutes') ?? 0);
  const orderRaw = Number(formData.get('displayOrder') ?? 0);
  const bufferBeforeMinutes = Math.min(
    24 * 60,
    Math.max(0, Number.isFinite(beforeRaw) ? Math.round(beforeRaw) : 0),
  );
  const bufferAfterMinutes = Math.min(
    24 * 60,
    Math.max(0, Number.isFinite(afterRaw) ? Math.round(afterRaw) : 0),
  );
  const displayOrder = Number.isFinite(orderRaw)
    ? Math.max(-MAX_DISPLAY_ORDER, Math.min(MAX_DISPLAY_ORDER, Math.round(orderRaw)))
    : 0;
  const image = String(formData.get('image') ?? '').trim() || null;
  // The UI only ever writes uploadImage's own output here, but a direct
  // POST could send any string — and this value later flows into
  // deleteStoredImage (an unlink) and next/image's src. Reject anything
  // that doesn't match the upload action's output shape.
  if (image && !isSiteImageReference(image, 'servicios')) {
    return 'La imagen tiene una ruta inválida. Subila de nuevo desde el formulario.';
  }

  const benefits = String(formData.get('benefits') ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (benefits.length > MAX_BENEFITS || benefits.some((benefit) => benefit.length > MAX_BENEFIT_LENGTH)) {
    return `Cargá hasta ${MAX_BENEFITS} beneficios de no más de ${MAX_BENEFIT_LENGTH} caracteres cada uno.`;
  }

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
    // Deduped defensively — a tampered POST repeating the same id would
    // otherwise hit the `professionalService` join table's own unique
    // constraint on `(professionalId, serviceId)` and surface as a P2002
    // that the catch below could misreport as a name/slug collision.
    professionalIds: [...new Set(formData.getAll('professionalIds').map(String))],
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

  let created;
  try {
    created = await db.service.create({
      data: {
        ...data,
        slug,
        professionals: { create: professionalIds.map((professionalId) => ({ professionalId })) },
      },
    });
  } catch (error) {
    // uniqueSlug's check-then-insert has a narrow race window (two
    // near-simultaneous creates with the same name) — the unique
    // constraint is the real backstop, this just turns that into a normal
    // form error instead of an unhandled 500 (see Phase 2 follow-up audit).
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return 'Ya existe un servicio con ese nombre. Probá con otro.';
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return 'Una de las profesionales seleccionadas ya no existe. Recargá la página e intentá de nuevo.';
    }
    throw error;
  }

  await logAudit(user.id, 'service.created', 'Service', created.id, { name: created.name });
  revalidatePath('/admin/servicios');
  revalidatePublicLanding();
  redirect('/admin/servicios');
}

export async function updateService(
  id: string,
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();
  // Ver el comentario de updateProfessionalAvailability: el id es entrada del
  // cliente y un objeto en su lugar se interpreta como filtro de Prisma.
  if (!isValidEntityId(id)) return 'El servicio no es válido. Recargá la página.';
  const parsed = parseService(formData);
  if (typeof parsed === 'string') return parsed;

  const { professionalIds, ...data } = parsed;

  // Renaming never touched `slug` before, so it silently went stale the
  // moment a service's name changed — only regenerate when the name
  // actually did, so unrelated saves don't churn the slug (and, with it,
  // any bookmarked/shared link) for no reason. Excludes this record's own
  // id from the collision check so renaming back toward a name close to
  // the current one doesn't false-positive against itself.
  const current = await db.service.findUnique({
    where: { id },
    select: { name: true, slug: true, image: true, updatedAt: true },
  });
  if (!current) return 'El servicio ya no existe. Recargá la página.';

  // Optimistic-concurrency check: the edit form carries the record's
  // updatedAt from render time. If another session saved in between, this
  // stale snapshot would silently overwrite every field (and re-derive the
  // slug from an outdated name) — reject instead of clobbering.
  const baseline = String(formData.get('baselineUpdatedAt') ?? '');
  if (!baseline || current.updatedAt.toISOString() !== baseline) {
    return 'Otra persona editó este servicio mientras tenías el formulario abierto. Recargá la página para ver la versión actual y volvé a aplicar tus cambios.';
  }
  const slug =
    current.name !== parsed.name
      ? await uniqueSlug(
          parsed.name,
          async (candidate) =>
            (await db.service.count({ where: { slug: candidate, NOT: { id } } })) > 0,
        )
      : undefined;

  try {
    await db.$transaction(async (tx) => {
      const updated = await tx.service.updateMany({
        where: { id, updatedAt: current.updatedAt },
        data: { ...data, ...(slug ? { slug } : {}) },
      });
      if (updated.count === 0) throw new StaleServiceEditError();

      await tx.professionalService.deleteMany({ where: { serviceId: id } });
      await tx.professionalService.createMany({
        data: professionalIds.map((professionalId) => ({ professionalId, serviceId: id })),
      });
    });
  } catch (error) {
    if (error instanceof StaleServiceEditError) {
      return 'Otra persona editó este servicio mientras tenías el formulario abierto. Recargá la página para ver la versión actual y volvé a aplicar tus cambios.';
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return 'Ya existe un servicio con ese nombre. Probá con otro.';
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return 'Una de las profesionales seleccionadas ya no existe. Recargá la página e intentá de nuevo.';
    }
    throw error;
  }

  if (current.image && current.image !== parsed.image) {
    await cleanupReplacedSiteImage(user.id, current.image);
  }

  await logAudit(user.id, 'service.updated', 'Service', id, { name: parsed.name });
  revalidatePath('/admin/servicios');
  revalidatePublicLanding();
  redirect('/admin/servicios');
}

export async function toggleServiceActive(id: string, nextActive: boolean) {
  const user = await requireAdmin();
  if (!isValidEntityId(id) || typeof nextActive !== 'boolean') return;
  await db.service.update({ where: { id }, data: { active: nextActive } });
  await logAudit(user.id, nextActive ? 'service.activated' : 'service.deactivated', 'Service', id);
  revalidatePath('/admin/servicios');
  revalidatePublicLanding();
}

export async function toggleServiceFeatured(id: string, nextFeatured: boolean) {
  const user = await requireAdmin();
  if (!isValidEntityId(id) || typeof nextFeatured !== 'boolean') return;
  await db.service.update({ where: { id }, data: { featured: nextFeatured } });
  await logAudit(user.id, nextFeatured ? 'service.featured' : 'service.unfeatured', 'Service', id);
  revalidatePath('/admin/servicios');
  revalidatePublicLanding();
}
