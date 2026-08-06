import { db } from '@/lib/db';

export async function getAllBusinessHours() {
  return db.businessHours.findMany({ orderBy: { weekday: 'asc' } });
}

export async function getProfessionalAvailabilityFor(professionalId: string) {
  return db.professionalAvailability.findMany({
    where: { professionalId },
    orderBy: { weekday: 'asc' },
  });
}

export async function getAvailabilityExceptions() {
  return db.availabilityException.findMany({
    include: { professional: true },
    orderBy: { date: 'asc' },
  });
}
