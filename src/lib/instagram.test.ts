import { describe, it, expect } from 'vitest';
import { normalizeInstagramHandle, buildInstagramUrl } from './instagram';

describe('normalizeInstagramHandle', () => {
  it.each([
    ['@swanestetica', 'swanestetica'],
    ['swanestetica', 'swanestetica'],
    ['  @swanestetica  ', 'swanestetica'],
    // The shapes an admin actually pastes from the browser or the app's
    // own share sheet — each of these used to be concatenated onto
    // "https://instagram.com/" verbatim, producing a 404.
    ['https://instagram.com/swanestetica', 'swanestetica'],
    ['https://www.instagram.com/swanestetica/', 'swanestetica'],
    ['instagram.com/swanestetica', 'swanestetica'],
    ['http://Instagram.com/swanestetica', 'swanestetica'],
    ['https://instagram.com/swanestetica?igsh=abc123', 'swanestetica'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeInstagramHandle(input)).toBe(expected);
  });
});

describe('buildInstagramUrl', () => {
  it('builds a profile URL from any accepted shape', () => {
    expect(buildInstagramUrl('@swan.estetica')).toBe('https://instagram.com/swan.estetica');
    expect(buildInstagramUrl('https://www.instagram.com/swan_estetica/')).toBe(
      'https://instagram.com/swan_estetica',
    );
  });

  it('returns null rather than a broken link for unusable input', () => {
    // Rendering nothing beats rendering a link that 404s.
    expect(buildInstagramUrl('')).toBeNull();
    expect(buildInstagramUrl('   ')).toBeNull();
    expect(buildInstagramUrl('swan estetica')).toBeNull();
    expect(buildInstagramUrl('@')).toBeNull();
  });
});
