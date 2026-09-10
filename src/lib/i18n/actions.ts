'use server';

import { cookies } from 'next/headers';

import { isLocale, LOCALE_COOKIE, localeCookieOptions, type Locale } from '@/lib/i18n/locale';

/** Stores only an allow-listed, non-sensitive display preference. */
export async function saveLocalePreference(locale: Locale): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, localeCookieOptions);
}
