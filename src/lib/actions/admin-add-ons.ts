'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { Prisma } from '@/generated/prisma/client';
import { requireAdmin } from '@/lib/auth/require-admin';
import { uniqueSlug } from '@/lib/slug';
import { isValidEntityId } from '@/lib/validation/entity-id';
import { logAudit } from '@/lib/audit';
import { revalidatePublicLanding } from '@/lib/revalidate-public';

/** Mismo mecanismo que en servicios y profesionales: ver updateAddOn. */
class StaleAddOnEditError extends Error {}

type ParsedAddOn = {
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  active: boolean;
  displayOrder: number;
  serviceIds: string[];
};

function parseAddOn(formData: FormData): ParsedAddOn | string {
  const name = String(formData.get('name') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim() || null;
  const price = Number(formData.get('price'));
  const displayOrder = Number(formData.get('displayOrder') ?? 0);
  const durationMinutes = Number(formData.get('durationMinutes') ?? 0);
  const serviceIds = [...new Set(formData.getAll('serviceIds').map(String))];

  if (name.length < 2 || name.length > 120) return 'El nombre debe tener entre 2 y 120 caracteres.';
  if (description && description.length > 300) return 'La descripción no puede superar 300 caracteres.';
  if (!Number.isFinite(price) || price < 0 || price > 99_999_999.99) return 'Ingresá un precio válido.';
  // Integer, and bounded. This value lengthens a real appointment, so a
  // fractional or absurd number would quietly corrupt the agenda instead of
  // failing loudly. 480 = a full working day, far past any real add-on.
  if (!Number.isInteger(durationMinutes) || durationMinutes < 0 || durationMinutes > 480) {
    return 'Los minutos que suma el adicional tienen que ser un número entero entre 0 y 480.';
  }
  if (!Number.isInteger(displayOrder) || displayOrder < -100_000 || displayOrder > 100_000) {
    return 'El orden debe ser un número entero válido.';
  }
  if (serviceIds.some((id) => !isValidEntityId(id))) return 'Uno de los servicios ya no es válido.';

  return {
    name,
    description,
    price,
    durationMinutes,
    active: formData.get('active') === 'on',
    displayOrder,
    serviceIds,
  };
}

async function ensureServicesExist(serviceIds: string[]) {
  if (!serviceIds.length) return true;
  return (await db.service.count({ where: { id: { in: serviceIds } } })) === serviceIds.length;
}

export async function createAddOn(_previous: string | undefined, formData: FormData) {
  const user = await requireAdmin();
  const parsed = parseAddOn(formData);
  if (typeof parsed === 'string') return parsed;
  if (!(await ensureServicesExist(parsed.serviceIds))) return 'Uno de los servicios fue eliminado. Recargá la página.';

  const slug = await uniqueSlug(parsed.name, async (candidate) =>
    Boolean(await db.addOn.count({ where: { slug: candidate } })),
  );
  const { serviceIds, ...data } = parsed;
  // Igual que createService y createProfessional: `uniqueSlug` mira y después
  // inserta, así que dos pestañas creando "Masaje" al mismo tiempo resuelven
  // el mismo slug y la segunda choca contra el índice único. Sin este catch,
  // la segunda caía en la página de error del panel y perdía todo el
  // formulario.
  let created;
  try {
    created = await db.addOn.create({
      data: { ...data, slug, services: { create: serviceIds.map((serviceId) => ({ serviceId })) } },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return 'Ya existe un adicional con ese nombre. Probá con otro.';
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return 'Uno de los servicios seleccionados ya no existe. Recargá la página e intentá de nuevo.';
    }
    throw error;
  }
  await logAudit(user.id, 'addon.created', 'AddOn', created.id, { name: created.name });
  revalidatePublicLanding();
  revalidatePath('/admin/adicionales');
  redirect('/admin/adicionales');
}

export async function updateAddOn(id: string, _previous: string | undefined, formData: FormData) {
  const user = await requireAdmin();
  if (!isValidEntityId(id)) return 'El adicional no es válido.';
  const parsed = parseAddOn(formData);
  if (typeof parsed === 'string') return parsed;
  if (!(await ensureServicesExist(parsed.serviceIds))) return 'Uno de los servicios fue eliminado. Recargá la página.';
  const current = await db.addOn.findUnique({
    where: { id },
    select: { name: true, updatedAt: true },
  });
  if (!current) return 'El adicional ya no existe.';

  // Concurrencia optimista, igual que en servicios y profesionales: el
  // formulario reenvía TODOS los campos más la lista completa de servicios,
  // así que un formulario abierto de antes no sólo revertía nombre y precio
  // — el deleteMany + createMany volvía a dejar los servicios asignados como
  // estaban al abrirlo, borrando la asignación que hubiera hecho otra
  // pestaña, y la pantalla igual redirigía como si hubiera guardado bien.
  const baseline = String(formData.get('baselineUpdatedAt') ?? '');
  const staleMessage =
    'Otra persona editó este adicional mientras tenías el formulario abierto. Recargá la página para ver la versión actual y volvé a aplicar tus cambios.';
  if (!baseline || current.updatedAt.toISOString() !== baseline) return staleMessage;

  const slug = current.name === parsed.name ? undefined : await uniqueSlug(parsed.name, async (candidate) =>
    Boolean(await db.addOn.count({ where: { slug: candidate, NOT: { id } } })),
  );
  const { serviceIds, ...data } = parsed;
  try {
    await db.$transaction(async (tx) => {
      // El `updatedAt` en el where es lo que cierra la ventana entre el
      // chequeo de arriba y la escritura: si cambió en el medio, count es 0.
      const updated = await tx.addOn.updateMany({
        where: { id, updatedAt: current.updatedAt },
        data: { ...data, ...(slug ? { slug } : {}) },
      });
      if (updated.count === 0) throw new StaleAddOnEditError();

      await tx.serviceAddOn.deleteMany({ where: { addOnId: id } });
      await tx.serviceAddOn.createMany({
        data: serviceIds.map((serviceId) => ({ serviceId, addOnId: id })),
      });
    });
  } catch (error) {
    if (error instanceof StaleAddOnEditError) return staleMessage;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return 'Ya existe un adicional con ese nombre. Probá con otro.';
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return 'Uno de los servicios seleccionados ya no existe. Recargá la página e intentá de nuevo.';
    }
    throw error;
  }
  await logAudit(user.id, 'addon.updated', 'AddOn', id, { name: parsed.name });
  revalidatePublicLanding();
  revalidatePath('/admin/adicionales');
  redirect('/admin/adicionales');
}
