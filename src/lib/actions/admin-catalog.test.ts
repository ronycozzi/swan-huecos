import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { db } from '@/lib/db';
import { createFixture, teardownFixture } from '@/lib/test-support/fixtures';
import { updateService } from '@/lib/actions/admin-services';
import { updateAddOn } from '@/lib/actions/admin-add-ons';
import { randomUUID } from 'node:crypto';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({ redirect: () => {} }));
vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: async () => ({ id: 'test-admin', role: 'admin' }),
  isAdminSession: async () => true,
}));
vi.mock('@/lib/audit', () => ({ logAudit: async () => {} }));

function serviceForm(
  name: string,
  baselineUpdatedAt: string | undefined,
  professionalId: string,
  displayOrder = '0',
) {
  const form = new FormData();
  form.set('name', name);
  form.set('category', 'Test');
  form.set('shortDescription', 'Descripción corta de prueba');
  form.set('fullDescription', 'Descripción completa de prueba');
  form.set('durationMinutes', '60');
  form.set('bufferBeforeMinutes', '0');
  form.set('bufferAfterMinutes', '0');
  form.set('price', '1000');
  form.set('mode', 'individual');
  form.set('confirmationMode', 'automatic');
  form.set('active', 'on');
  form.set('displayOrder', displayOrder);
  form.append('professionalIds', professionalId);
  if (baselineUpdatedAt) form.set('baselineUpdatedAt', baselineUpdatedAt);
  return form;
}

describe('admin catalog concurrency and numeric boundaries', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;

  beforeAll(async () => {
    fixture = await createFixture();
  });

  afterAll(async () => {
    await teardownFixture(fixture);
  });

  it('rejects an edit request that omits its concurrency baseline', async () => {
    const result = await updateService(
      fixture.service.id,
      undefined,
      serviceForm('Sin baseline', undefined, fixture.professional.id),
    );

    expect(result).toContain('Otra persona editó este servicio');
  });

  it('lets only one of two simultaneous edits based on the same snapshot win', async () => {
    const baseline = await db.service.findUniqueOrThrow({ where: { id: fixture.service.id } });
    await new Promise((resolve) => setTimeout(resolve, 5));

    const results = await Promise.all([
      updateService(
        fixture.service.id,
        undefined,
        serviceForm('Edición concurrente A', baseline.updatedAt.toISOString(), fixture.professional.id),
      ),
      updateService(
        fixture.service.id,
        undefined,
        serviceForm('Edición concurrente B', baseline.updatedAt.toISOString(), fixture.professional.id),
      ),
    ]);

    expect(results.filter((result) => result === undefined)).toHaveLength(1);
    expect(results.filter((result) => result?.includes('Otra persona editó'))).toHaveLength(1);
  });

  it('clamps a crafted display order before it reaches the Prisma Int column', async () => {
    const current = await db.service.findUniqueOrThrow({ where: { id: fixture.service.id } });
    const result = await updateService(
      fixture.service.id,
      undefined,
      serviceForm(
        current.name,
        current.updatedAt.toISOString(),
        fixture.professional.id,
        '1e100',
      ),
    );

    expect(result).toBeUndefined();
    expect(
      (await db.service.findUniqueOrThrow({ where: { id: fixture.service.id } })).displayOrder,
    ).toBe(100_000);
  });
});

/**
 * updateAddOn tenía el mismo agujero que updateService antes de su baseline:
 * el formulario reenvía todos los campos MÁS la lista completa de servicios
 * asignados, y el guardado hacía deleteMany + createMany sobre esa lista. Una
 * pestaña abierta de antes no sólo revertía nombre y precio: deshacía la
 * asignación de servicios hecha desde otra pantalla, y redirigía como si
 * hubiera guardado bien.
 */
describe('concurrencia al editar un adicional', () => {
  let fixture: Awaited<ReturnType<typeof createFixture>>;
  let addOnId: string;

  beforeAll(async () => {
    fixture = await createFixture();
    const addOn = await db.addOn.create({
      data: {
        slug: `test-addon-conc-${randomUUID().slice(0, 8)}`,
        name: `Adicional concurrencia ${randomUUID().slice(0, 6)}`,
        price: 1500,
        durationMinutes: 15,
      },
    });
    addOnId = addOn.id;
  });

  afterAll(async () => {
    await db.addOn.deleteMany({ where: { id: addOnId } });
    await teardownFixture(fixture);
  });

  function addOnForm(name: string, baselineUpdatedAt: string | undefined, serviceIds: string[]) {
    const form = new FormData();
    form.set('name', name);
    form.set('price', '1500');
    form.set('durationMinutes', '15');
    form.set('displayOrder', '0');
    form.set('active', 'on');
    for (const serviceId of serviceIds) form.append('serviceIds', serviceId);
    if (baselineUpdatedAt) form.set('baselineUpdatedAt', baselineUpdatedAt);
    return form;
  }

  it('rechaza una edición sin su baseline', async () => {
    const result = await updateAddOn(addOnId, undefined, addOnForm('Sin baseline', undefined, []));
    expect(result).toContain('Otra persona editó este adicional');
  });

  it('no deja que una pestaña vieja deshaga la asignación de servicios', async () => {
    const baseline = await db.addOn.findUniqueOrThrow({ where: { id: addOnId } });

    // Pestaña A asigna el servicio al adicional.
    const first = await updateAddOn(
      addOnId,
      undefined,
      addOnForm('Adicional con servicio', baseline.updatedAt.toISOString(), [fixture.service.id]),
    );
    expect(first).toBeUndefined();

    // Pestaña B guarda con el snapshot anterior y sin servicios tildados.
    const second = await updateAddOn(
      addOnId,
      undefined,
      addOnForm('Adicional sin servicio', baseline.updatedAt.toISOString(), []),
    );
    expect(second).toContain('Otra persona editó este adicional');

    // La asignación de A sigue en pie.
    const links = await db.serviceAddOn.findMany({ where: { addOnId } });
    expect(links.map((link) => link.serviceId)).toEqual([fixture.service.id]);
  });
});
