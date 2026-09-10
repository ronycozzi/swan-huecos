/**
 * wa.me needs a full international MSISDN, and clients type their number the
 * way they'd say it out loud: `011 15 3456-7890`.
 *
 * Two corrections are needed, not one. Dropping the trunk `0` was already
 * here; dropping the mobile `15` was not, and that is the one that matters
 * most locally — writing the 15 IS the normal way to give an Argentine
 * mobile. Left in, it produced `wa.me/549111534567890`, fourteen digits, a
 * number that does not exist. The salon has no automatic client notification
 * yet, so that button is its only real channel: the owner pressed it,
 * WhatsApp opened on nothing, and she believed she had written to the
 * client. The unit test even asserted the broken output as correct, so the
 * green suite was certifying the bug.
 */
const MOBILE_NSN_LENGTH = 10;

/**
 * Removes the mobile `15` that sits between the area code and the
 * subscriber number.
 *
 * Argentine area codes are 2, 3 or 4 digits (11, 351, 2944), so the `15`
 * has no fixed position — but the national number without it is always 10
 * digits, which makes 12 the only length worth touching, and the `15` can
 * only start right after a valid area-code length. The first match wins;
 * an area code beginning with 1 is only ever `11`, so a `15` at index 2
 * cannot be part of a longer area code.
 *
 * Still best-effort, deliberately: getting every case right needs the full
 * prefix table. Anything that doesn't match the shape is left untouched
 * rather than mangled.
 */
function stripMobileFifteen(nationalNumber: string): string {
  if (nationalNumber.length !== MOBILE_NSN_LENGTH + 2) return nationalNumber;

  for (const areaLength of [2, 3, 4]) {
    if (nationalNumber.slice(areaLength, areaLength + 2) === '15') {
      return nationalNumber.slice(0, areaLength) + nationalNumber.slice(areaLength + 2);
    }
  }
  return nationalNumber;
}

function normalizeArgentinePhone(digitsOnly: string): string {
  // Already an international mobile — but it can still carry a stray 15
  // when someone writes "+54 9 11 15 3456 7890".
  if (digitsOnly.startsWith('549')) return `549${stripMobileFifteen(digitsOnly.slice(3))}`;
  // `54` without the mobile `9` is a landline in international form. Left
  // exactly as given: inserting a 9 would silently reinterpret it as a
  // mobile, which is a different subscriber.
  if (digitsOnly.startsWith('54')) return digitsOnly;

  const local = digitsOnly.startsWith('0') ? digitsOnly.slice(1) : digitsOnly;
  return `549${stripMobileFifteen(local)}`;
}

function normalizePhoneDigits(phone: string): string {
  const trimmed = phone.trim();
  const digitsOnly = trimmed.replace(/[^\d]/g, '');
  // A number explicitly entered with a non-Argentine country code must not
  // be reinterpreted as an Argentine local number. This matters for
  // tourists and clients who kept a foreign WhatsApp account.
  if (trimmed.startsWith('+') && !digitsOnly.startsWith('54')) return digitsOnly;
  return normalizeArgentinePhone(digitsOnly);
}

/** Enough digits to reach the client after normalization, without guessing missing area codes. */
export function isContactablePhone(phone: string): boolean {
  const digits = normalizePhoneDigits(phone);
  if (digits.startsWith('54')) return digits.length === 12 || digits.length === 13;
  return digits.length >= 8 && digits.length <= 15;
}

/** E.164-style (+54...) version of the same normalization, for structured data / metadata. */
export function normalizePhoneForDisplay(phone: string): string {
  return `+${normalizePhoneDigits(phone)}`;
}

/** wa.me deep link to message a client directly — no business account needed for this direction. */
export function buildWhatsAppLink(phone: string, message: string): string {
  const digitsOnly = normalizePhoneDigits(phone);
  return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;
}
