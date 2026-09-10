import { describe, it, expect } from 'vitest';
import { buildWhatsAppLink, isContactablePhone, normalizePhoneForDisplay } from './whatsapp';

/** The digits wa.me actually receives. */
function target(phone: string): string {
  return buildWhatsAppLink(phone, 'hola').replace('https://wa.me/', '').replace('?text=hola', '');
}

describe('buildWhatsAppLink', () => {
  it('leaves an already-international number untouched', () => {
    expect(buildWhatsAppLink('+54 9 11 2345-6789', 'hola')).toBe(
      'https://wa.me/5491123456789?text=hola',
    );
  });

  it('normalizes a bare local number with no trunk prefix', () => {
    expect(buildWhatsAppLink('11 1234-5678', 'hola')).toBe('https://wa.me/5491112345678?text=hola');
  });

  it('escapes the message text', () => {
    const link = buildWhatsAppLink('1123456789', 'Hola! ¿Cómo estás?');
    expect(link).toContain(encodeURIComponent('Hola! ¿Cómo estás?'));
  });

  describe('el 15 de celular', () => {
    // This is how people here write a mobile, and it was going straight
    // through: `011 15 3456-7890` produced wa.me/549111534567890 — fourteen
    // digits, a number that does not exist. The previous version of this
    // test asserted that broken output as if it were correct.
    it('drops the 15 after a 2-digit area code (11)', () => {
      expect(target('011 15 3456-7890')).toBe('5491134567890');
      expect(target('11 15 3456 7890')).toBe('5491134567890');
    });

    it('drops the 15 after a 3-digit area code (351)', () => {
      expect(target('0351 15 234-5678')).toBe('5493512345678');
    });

    it('drops the 15 after a 4-digit area code (2944)', () => {
      expect(target('02944 15 12-3456')).toBe('5492944123456');
    });

    it('drops a 15 that survived into an international number', () => {
      expect(target('+54 9 11 15 3456-7890')).toBe('5491134567890');
    });

    it('leaves a number alone when there is no 15 to drop', () => {
      // Same area code, no 15: the shape must not be mangled.
      expect(target('011 3456-7890')).toBe('5491134567890');
      expect(target('0351 234-5678')).toBe('5493512345678');
    });

    it('does not mistake subscriber digits for the 15', () => {
      // "15" appears inside the subscriber number, not after the area code.
      // Length is 10, not 12, so nothing is stripped.
      expect(target('11 1523-4567')).toBe('5491115234567');
    });
  });

  it('does not turn a landline in international form into a mobile', () => {
    // +54 11 … with no 9 is a landline. Inserting one would point at a
    // different subscriber entirely.
    expect(target('+54 11 4321-8765')).toBe('541143218765');
  });

  it('preserves an explicitly international non-Argentine number', () => {
    expect(target('+1 212 555 0123')).toBe('12125550123');
    expect(normalizePhoneForDisplay('+34 612 34 56 78')).toBe('+34612345678');
  });

  it('rejects incomplete Argentine numbers that cannot be contacted', () => {
    expect(isContactablePhone('123456')).toBe(false);
    expect(isContactablePhone('011 3456-7890')).toBe(true);
    expect(isContactablePhone('+1 212 555 0123')).toBe(true);
  });
});

describe('normalizePhoneForDisplay', () => {
  it('applies the same normalization with a + prefix', () => {
    expect(normalizePhoneForDisplay('011 15 3456-7890')).toBe('+5491134567890');
  });
});
