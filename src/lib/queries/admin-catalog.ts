import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { ACTIVE_APPOINTMENT_STATUSES } from '@/lib/appointment-status';

/**
 * Admin reads need every field (including inactive rows) — unlike
 * catalog.ts, which only returns the public shape for active services.
 */
export async function getAllServicesAdmin() {
  await requireAdmin();
  return db.service.findMany({
    orderBy: { displayOrder: 'asc' },
    include: { professionals: { include: { professional: true } } },
  });
}

export async function getAllAddOnsAdmin() {
  await requireAdmin();
  return db.addOn.findMany({
    orderBy: { displayOrder: 'asc' },
    include: { services: { include: { service: { select: { id: true, name: true } } } } },
  });
}

export async function getAddOnByIdAdmin(id: string) {
  await requireAdmin();
  return db.addOn.findUnique({ where: { id }, include: { services: true } });
}

export async function getServiceByIdAdmin(id: string) {
  await requireAdmin();
  return db.service.findUnique({
    where: { id },
    include: { professionals: true },
  });
}

export async function getAllProfessionalsAdmin() {
  await requireAdmin();
  return db.professional.findMany({
    orderBy: { displayOrder: 'asc' },
    include: { services: { select: { serviceId: true } } },
  });
}

export async function getProfessionalByIdAdmin(id: string) {
  await requireAdmin();
  return db.professional.findUnique({
    where: { id },
    include: { services: true },
  });
}


/** Deactivating a professional/service doesn't touch their existing
 * appointments — this warns the admin how many future ones would be left
 * with no way to be reassigned to a new booking (see Phase 2 follow-up
 * audit), instead of silently flipping the toggle with no signal. */
export async function getFutureAppointmentCountsByProfessional(): Promise<Record<string, number>> {
  await requireAdmin();
  const rows = await db.appointment.groupBy({
    by: ['professionalId'],
    where: { status: { in: [...ACTIVE_APPOINTMENT_STATUSES] }, startsAt: { gt: new Date() } },
    _count: { _all: true },
  });
  return Object.fromEntries(rows.map((row) => [row.professionalId, row._count._all]));
}

export async function getFutureAppointmentCountsByService(): Promise<Record<string, number>> {
  await requireAdmin();
  const rows = await db.appointment.groupBy({
    by: ['serviceId'],
    where: { status: { in: [...ACTIVE_APPOINTMENT_STATUSES] }, startsAt: { gt: new Date() } },
    _count: { _all: true },
  });
  return Object.fromEntries(rows.map((row) => [row.serviceId, row._count._all]));
}
