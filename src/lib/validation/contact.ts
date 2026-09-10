// Requires at least one digit — without the lookahead, a symbol-only string
// like "+++++++" or "------" matched the character class and passed as a
// "valid" phone, producing a client record with no way to actually contact
// them (buildWhatsAppLink would strip it down to an empty digit string).
const PHONE_PATTERN = /^(?=.*\d)[0-9+()\-\s]{6,25}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidPhone(phone: string): boolean {
  return PHONE_PATTERN.test(phone.trim());
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  // The pattern alone lets a `.` inside `[^\s@]+` repeat consecutively —
  // "test@sub..com" matches it — so reject consecutive dots explicitly.
  return EMAIL_PATTERN.test(trimmed) && !trimmed.includes('..');
}

export function isValidTime(time: string): boolean {
  return TIME_PATTERN.test(time);
}

export const MAX_NAME_LENGTH = 80;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_NOTES_LENGTH = 1000;
