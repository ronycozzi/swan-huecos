import { describe, it, expect } from 'vitest';
import { isValidPhone, isValidEmail, isValidTime } from './contact';

describe('isValidPhone', () => {
  it('accepts realistic phone formats', () => {
    expect(isValidPhone('+54 9 11 2345-6789')).toBe(true);
    expect(isValidPhone('1123456789')).toBe(true);
    expect(isValidPhone('(011) 2345-6789')).toBe(true);
  });

  it('rejects garbage, empty, and letter-containing input', () => {
    expect(isValidPhone('')).toBe(false);
    expect(isValidPhone('abc')).toBe(false);
    expect(isValidPhone('123')).toBe(false); // too short
    expect(isValidPhone('call me maybe 8675309')).toBe(false);
  });

  it('rejects digit-free symbol strings that otherwise fit the character class', () => {
    expect(isValidPhone('+++++++')).toBe(false);
    expect(isValidPhone('------')).toBe(false);
    expect(isValidPhone('(   )  ')).toBe(false);
  });
});

describe('isValidEmail', () => {
  it('accepts a plausible email', () => {
    expect(isValidEmail('persona@example.com')).toBe(true);
  });

  it('rejects malformed input', () => {
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('missing-domain@')).toBe(false);
    expect(isValidEmail('@missing-local.com')).toBe(false);
  });

  it('rejects consecutive dots', () => {
    expect(isValidEmail('test@sub..com')).toBe(false);
    expect(isValidEmail('te..st@example.com')).toBe(false);
  });
});

describe('isValidTime', () => {
  it('accepts zero-padded HH:mm within range', () => {
    expect(isValidTime('00:00')).toBe(true);
    expect(isValidTime('09:00')).toBe(true);
    expect(isValidTime('23:59')).toBe(true);
  });

  it('rejects out-of-range or malformed times', () => {
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('12:60')).toBe(false);
    expect(isValidTime('9:00')).toBe(false);
    expect(isValidTime('')).toBe(false);
  });
});
