import { describe, expect, it } from 'vitest';

import { Prisma } from '@/generated/prisma/client';
import {
  isPublicCodeCollision,
  isSlotRace,
  retryOnPublicCodeCollision,
} from '@/lib/db-errors';

function uniqueError(field: string) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: {
      driverAdapterError: {
        cause: { constraint: { fields: [`"${field}"`] } },
      },
    },
  });
}

describe('database conflict classification', () => {
  it('does not report a public-code collision as an occupied slot', () => {
    const error = uniqueError('publicCode');

    expect(isPublicCodeCollision(error)).toBe(true);
    expect(isSlotRace(error)).toBe(false);
  });

  it('keeps the active-slot unique constraint classified as a slot race', () => {
    const error = uniqueError('professionalId');

    expect(isPublicCodeCollision(error)).toBe(false);
    expect(isSlotRace(error)).toBe(true);
  });

  it('retries with a fresh code and returns the successful result', async () => {
    let attempts = 0;
    const result = await retryOnPublicCodeCollision(async () => {
      attempts += 1;
      if (attempts === 1) throw uniqueError('publicCode');
      return 'created';
    });

    expect(result).toBe('created');
    expect(attempts).toBe(2);
  });
});
