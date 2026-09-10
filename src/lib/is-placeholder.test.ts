import { describe, it, expect } from 'vitest';

import { isPlaceholder } from './is-placeholder';

/**
 * This guard is what stands between an unfilled field and the public site.
 * It only recognised the CMS convention (`[Completar: …]`), so the shape the
 * SEED writes went straight through: the landing published a team member
 * literally called "[Nombre profesional depilación]", brackets and all, in
 * fourth position under three real names. Anyone evaluating the site read it
 * as unfinished — correctly.
 */
describe('isPlaceholder', () => {
  it('catches the CMS convention, anywhere in the string', () => {
    expect(isPlaceholder('[Completar: dirección]')).toBe(true);
    // The footer's legal note embeds the marker mid-sentence.
    expect(
      isPlaceholder('Política de privacidad y términos — [Completar antes de publicar].'),
    ).toBe(true);
  });

  it('catches the seed convention: a value wrapped in brackets', () => {
    expect(isPlaceholder('[Nombre profesional depilación]')).toBe(true);
    expect(isPlaceholder('[Nombre profesional 1]')).toBe(true);
    expect(isPlaceholder('[Nombre instructora Pilates]')).toBe(true);
    expect(isPlaceholder('  [Nombre profesional 2]  ')).toBe(true);
  });

  it('treats empty and missing values as unfilled', () => {
    expect(isPlaceholder('')).toBe(true);
    expect(isPlaceholder('   ')).toBe(true);
    expect(isPlaceholder(null)).toBe(true);
    expect(isPlaceholder(undefined)).toBe(true);
  });

  it('does not swallow real content', () => {
    // Getting this wrong in the other direction hides a salon's real data,
    // which is worse than showing a bracket: nobody would ever notice.
    expect(isPlaceholder('Laura')).toBe(false);
    expect(isPlaceholder('Av. Santa Fe 1234, CABA')).toBe(false);
    expect(isPlaceholder('+54 9 11 3456-7890')).toBe(false);
    expect(isPlaceholder('Tratamientos faciales y corporales')).toBe(false);
    // Brackets INSIDE a sentence are ordinary punctuation, not a placeholder.
    expect(isPlaceholder('Atención personalizada [con turno previo] en el salón.')).toBe(false);
  });
});
