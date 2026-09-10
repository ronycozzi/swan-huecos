import { describe, expect, it } from 'vitest';

import { isValidEntityId, isValidOptionalEntityId } from './entity-id';

describe('entity id validation', () => {
  it('accepts cuid, UUID-style and deterministic ids', () => {
    expect(isValidEntityId('cm0abc123xyz')).toBe(true);
    expect(isValidEntityId('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isValidEntityId('professional_1-6')).toBe(true);
    expect(isValidOptionalEntityId(null)).toBe(true);
  });

  it('rejects empty, oversized and structured input', () => {
    expect(isValidEntityId('')).toBe(false);
    expect(isValidEntityId('x'.repeat(65))).toBe(false);
    expect(isValidEntityId('../appointment')).toBe(false);
    expect(isValidEntityId({ id: 'abc' })).toBe(false);
  });
});
