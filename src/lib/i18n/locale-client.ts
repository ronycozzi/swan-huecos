export const LOCALES = ['es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'es';
export const LOCALE_COOKIE = 'swan_locale';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function htmlLang(locale: Locale): 'es-AR' | 'en' {
  return locale === 'en' ? 'en' : 'es-AR';
}

export function publicLocalePath(locale: Locale, path = '/'): string {
  const normalized = path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  return locale === 'en' ? `/en${normalized}` || '/en' : normalized || '/';
}
