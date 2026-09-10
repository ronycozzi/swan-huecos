import { describe, expect, it } from 'vitest';

import { normalizeGaMeasurementId } from '@/lib/analytics/config';

describe('normalizeGaMeasurementId', () => {
  it('accepts and normalizes a GA4 web measurement ID', () => {
    expect(normalizeGaMeasurementId(' g-abc123xyz ')).toBe('G-ABC123XYZ');
  });

  it.each([undefined, '', 'G-', 'UA-12345-1', 'G-ABC_123', 'placeholder'])(
    'rejects an absent or malformed ID: %s',
    (value) => {
      expect(normalizeGaMeasurementId(value)).toBeNull();
    },
  );
});

