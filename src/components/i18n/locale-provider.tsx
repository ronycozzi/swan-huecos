'use client';

import { createContext, useContext, useEffect, type ReactNode } from 'react';

import { htmlLang, type Locale } from '@/lib/i18n/locale-client';

const LocaleContext = createContext<Locale>('es');

type LocaleProviderProps = {
  locale: Locale;
  children: ReactNode;
};

/**
 * Client components in the panel can read the server-selected preference
 * without prop-drilling it through every form, dialog and table control.
 */
export function LocaleProvider({ locale, children }: LocaleProviderProps) {
  useEffect(() => {
    // Se restituye al desmontar: sin esto, pasar de una ruta en inglés a una
    // en español por navegación de cliente dejaba el documento declarando el
    // idioma anterior, porque el efecto ya no vuelve a correr.
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = htmlLang(locale);

    return () => {
      root.lang = previous;
    };
  }, [locale]);

  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}
