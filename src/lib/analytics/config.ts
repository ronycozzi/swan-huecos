export const ANALYTICS_CONSENT_STORAGE_KEY = 'swan_analytics_consent_v1';

const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/;

/**
 * A malformed or placeholder ID must fail closed: loading gtag with the
 * wrong destination would silently mix Swan's traffic into another
 * property and make both properties' reports unreliable.
 */
export function normalizeGaMeasurementId(value: string | undefined): string | null {
  const candidate = value?.trim().toUpperCase();
  return candidate && GA_MEASUREMENT_ID_PATTERN.test(candidate) ? candidate : null;
}

export const gaMeasurementId = normalizeGaMeasurementId(
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
);
