import { describe, it, expect } from 'vitest';
import { db } from '@/lib/db';

/**
 * Tripwire for the hand-written partial unique indexes. They exist only in
 * raw migration SQL — schema.prisma can't express them — so a future
 * `prisma migrate dev` diffing schema vs. database would propose DROPping
 * them as "drift" and, if accepted, silently remove the only DB-level
 * guarantees against double-booking and duplicate availability exceptions.
 * These assertions turn that silent loss into a red test.
 */
describe('hand-written partial unique indexes', () => {
  it('Appointment_active_slot_unique exists and excludes group-mode appointments', async () => {
    const rows = await db.$queryRaw<{ indexdef: string }[]>`
      SELECT indexdef FROM pg_indexes WHERE indexname = 'Appointment_active_slot_unique'
    `;
    expect(rows).toHaveLength(1);
    const def = rows[0].indexdef;
    expect(def).toContain('UNIQUE');
    expect(def).toContain('WHERE');
    // Both conditions of the partial predicate: active statuses only, and
    // individual-mode only (group services allow up to `capacity` rows).
    expect(def).toMatch(/pending/);
    expect(def).toMatch(/confirmed/);
    expect(def).toMatch(/individual/);
  });

  it('AvailabilityException partial unique indexes exist for both scopes', async () => {
    const rows = await db.$queryRaw<{ indexname: string; indexdef: string }[]>`
      SELECT indexname, indexdef FROM pg_indexes
      WHERE indexname IN (
        'AvailabilityException_professional_date_unique',
        'AvailabilityException_business_date_unique'
      )
    `;
    expect(rows.map((r) => r.indexname).sort()).toEqual([
      'AvailabilityException_business_date_unique',
      'AvailabilityException_professional_date_unique',
    ]);
    for (const row of rows) {
      expect(row.indexdef).toContain('UNIQUE');
      expect(row.indexdef).toContain('WHERE');
    }
  });
});
