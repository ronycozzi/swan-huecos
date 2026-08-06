import { db } from '@/lib/db';

/**
 * Admin reads need every field (including inactive rows) — unlike
 * catalog.ts, which only returns the public shape for active services.
 */
export async function getAllServicesAdmin() {
  return db.service.findMany({
    orderBy: { displayOrder: 'asc' },
    include: { professionals: { include: { professional: true } } },
  });
}

export async function getServiceByIdAdmin(id: string) {
  return db.service.findUnique({
    where: { id },
    include: { professionals: true },
  });
}

export async function getAllProfessionalsAdmin() {
  return db.professional.findMany({ orderBy: { displayOrder: 'asc' } });
}

export async function getProfessionalByIdAdmin(id: string) {
  return db.professional.findUnique({
    where: { id },
    include: { services: true },
  });
}
