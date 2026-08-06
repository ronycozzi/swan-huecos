import { db } from '@/lib/db';
import type { Service, Professional } from '@/lib/data/types';

/**
 * Server-only reads backing the public landing + booking flow. Shapes match
 * lib/data/types.ts on purpose — that mock layer was the interim shape
 * contract while the DB didn't exist yet; components typed against it keep
 * working unchanged now that the data is real.
 */
export async function getActiveServices(): Promise<Service[]> {
  const rows = await db.service.findMany({
    where: { active: true },
    orderBy: { displayOrder: 'asc' },
    include: { professionals: { select: { professionalId: true } } },
  });

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    shortDescription: row.shortDescription,
    fullDescription: row.fullDescription,
    benefits: row.benefits,
    durationMinutes: row.durationMinutes,
    mode: row.mode,
    capacity: row.capacity,
    price: row.price ? Number(row.price) : null,
    priceVisible: row.priceVisible,
    image: row.image,
    professionalIds: row.professionals.map((p) => p.professionalId),
    active: row.active,
    featured: row.featured,
    displayOrder: row.displayOrder,
  }));
}

/** Weekdays (0=domingo … 6=sábado) with no BusinessHours row — genuinely closed, not a guess. */
export async function getClosedWeekdays(): Promise<number[]> {
  const rows = await db.businessHours.findMany({ select: { weekday: true } });
  const open = new Set(rows.map((r) => r.weekday));
  return [0, 1, 2, 3, 4, 5, 6].filter((weekday) => !open.has(weekday));
}

export type OpenBusinessHours = { weekday: number; opensAt: string; closesAt: string };

/** Public business hours (open days only) — used for the LocalBusiness structured data. */
export async function getOpenBusinessHours(): Promise<OpenBusinessHours[]> {
  return db.businessHours.findMany({
    select: { weekday: true, opensAt: true, closesAt: true },
    orderBy: { weekday: 'asc' },
  });
}

export async function getProfessionals(): Promise<Professional[]> {
  const rows = await db.professional.findMany({
    where: { active: true },
    orderBy: { displayOrder: 'asc' },
  });

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    specialty: row.specialty ?? '',
    bio: row.bio ?? '',
    active: row.active,
    visibleOnLanding: row.visibleOnLanding,
    displayOrder: row.displayOrder,
  }));
}
