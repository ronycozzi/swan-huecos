import type { Locale } from '@/lib/i18n/locale-client';

export function formatDuration(minutes: number, locale: Locale = 'es'): string {
  const minuteLabel = locale === 'en' ? 'min' : 'min';
  const hourLabel = locale === 'en' ? 'hr' : 'h';
  if (minutes < 60) return `${minutes} ${minuteLabel}`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0
    ? `${hours} ${hourLabel}`
    : `${hours} ${hourLabel} ${rest} ${minuteLabel}`;
}

/**
 * Argentine peso formatting, shared by the landing, the admin catalog and
 * the JSON-LD priceRange so they can't drift.
 *
 * Previously every call site did `` `$${price}` ``, which renders 15000 as
 * "$15000" (no thousands separator) and 15000.5 as "$15000.5" (English
 * decimal point, and a stray half-cent). `es-AR` gives "15.000" — dot for
 * thousands, comma for decimals.
 *
 * Note the locale here is deliberate and NOT the one used for dates: the
 * date/time formatters across the app use plain `'es'` because `'es-AR'`
 * resolves to a 12-hour clock in CLDR and would put "02:30 p. m." into every
 * appointment time. Currency has no such hazard, so it gets the real locale.
 *
 * Accepts anything numeric-ish because the public queries convert Prisma's
 * Decimal to a JS number while the admin queries pass the Decimal straight
 * through.
 */
function priceFormatter(locale: Locale) {
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function formatPrice(
  price: number | string | { toString(): string },
  locale: Locale = 'es',
): string {
  const value = typeof price === 'number' ? price : Number(price.toString());
  if (!Number.isFinite(value)) return '—';
  return priceFormatter(locale).format(value);
}
