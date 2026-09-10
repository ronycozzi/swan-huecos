import { describe, expect, it } from 'vitest';

import { htmlLang, isLocale, publicLocalePath } from './locale-client';

describe('locale helpers', () => {
  it('only accepts the two supported display locales', () => {
    expect(isLocale('es')).toBe(true);
    expect(isLocale('en')).toBe(true);
    expect(isLocale('en-US')).toBe(false);
    expect(isLocale('fr')).toBe(false);
  });

  it('keeps Spanish canonical at root and scopes English under /en', () => {
    expect(publicLocalePath('es')).toBe('/');
    expect(publicLocalePath('en')).toBe('/en');
    expect(publicLocalePath('es', '/privacidad')).toBe('/privacidad');
    expect(publicLocalePath('en', '/privacidad')).toBe('/en/privacidad');
  });

  it('publishes the matching document language', () => {
    expect(htmlLang('es')).toBe('es-AR');
    expect(htmlLang('en')).toBe('en');
  });
});
