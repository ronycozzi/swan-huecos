import 'server-only';

import { cookies } from 'next/headers';

import {
  DEFAULT_LOCALE,
  isLocale,
  LOCALE_COOKIE,
  type Locale,
} from '@/lib/i18n/locale-client';

export {
  DEFAULT_LOCALE,
  htmlLang,
  isLocale,
  LOCALES,
  LOCALE_COOKIE,
  publicLocalePath,
} from '@/lib/i18n/locale-client';
export type { Locale } from '@/lib/i18n/locale-client';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function getLocalePreference(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export const localeCookieOptions = {
  path: '/',
  maxAge: ONE_YEAR_SECONDS,
  // The preference is read only by Server Components/Actions; the browser
  // never needs script access to it, so avoid exposing even this harmless
  // setting to an injected script.
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
};
