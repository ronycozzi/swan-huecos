const PHONE_PATTERN = /^[0-9+()\-\s]{6,25}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidPhone(phone: string): boolean {
  return PHONE_PATTERN.test(phone.trim());
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function isValidTime(time: string): boolean {
  return TIME_PATTERN.test(time);
}

export const MAX_NAME_LENGTH = 80;
export const MAX_NOTES_LENGTH = 1000;
