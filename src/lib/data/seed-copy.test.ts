import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

import { SEED_PROFESSIONAL_BIOS, SEED_SERVICE_COPY } from './seed-copy';

/**
 * Anti-drift guard for the launch checklist.
 *
 * `lib/launch-readiness.ts` tells the owner which professionals and services
 * still carry text the system invented, by comparing against these lists. It
 * used to keep its own hand-typed copy, and the two drifted in both
 * directions at once: the seed grew a fourth professional bio the list never
 * learned about — so the blocker reported green while two active
 * professionals published an invented bio — and the service list still held
 * two strings from a service the seed had already deleted, so that check
 * could never fire at all.
 *
 * Reading the seed as TEXT rather than importing it is deliberate:
 * `prisma/seed.ts` opens a database connection at import time, and this has
 * to run without one.
 */
const seedSource = readFileSync(join(process.cwd(), 'prisma', 'seed.ts'), 'utf8');

/** Every single-quoted string assigned to `field:` in the seed, in order. */
function seedStrings(field: string): string[] {
  const pattern = new RegExp(String.raw`\b${field}:\s*\n?\s*'((?:[^'\\]|\\.)*)'`, 'g');
  return [...seedSource.matchAll(pattern)].map((match) => match[1].replace(/\\'/g, "'"));
}

describe('el copy del seed queda registrado', () => {
  it('registra todas las bios que escribe el seed', () => {
    const inSeed = seedStrings('bio');
    expect(inSeed.length).toBeGreaterThan(0);
    // The exact failure that shipped: seed 4, list 3.
    expect(inSeed.length).toBe(SEED_PROFESSIONAL_BIOS.length);
    for (const bio of inSeed) {
      expect(SEED_PROFESSIONAL_BIOS, `bio sin registrar en seed-copy.ts: "${bio}"`).toContain(bio);
    }
  });

  it('registra todas las descripciones de servicio que escribe el seed', () => {
    const inSeed = [...seedStrings('shortDescription'), ...seedStrings('fullDescription')];
    expect(inSeed.length).toBeGreaterThan(0);
    for (const copy of inSeed) {
      expect(SEED_SERVICE_COPY, `copy sin registrar en seed-copy.ts: "${copy}"`).toContain(copy);
    }
  });

  it('no registra copy que el seed ya no escribe', () => {
    // The other direction, which is how the service list rotted: strings
    // left behind by a deleted service made a dead check look alive.
    for (const bio of SEED_PROFESSIONAL_BIOS) {
      expect(seedSource.includes(bio), `bio registrada que el seed ya no escribe: "${bio}"`).toBe(
        true,
      );
    }
    for (const copy of SEED_SERVICE_COPY) {
      expect(seedSource.includes(copy), `copy registrada que el seed ya no escribe: "${copy}"`).toBe(
        true,
      );
    }
  });
});
