'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';

import { saveLocalePreference } from '@/lib/i18n/actions';
import type { Locale } from '@/lib/i18n/locale-client';
import { cn } from '@/lib/cn';

type LanguageSwitcherProps = {
  locale: Locale;
  /** Public pages navigate to the localized equivalent; admin refreshes in place. */
  destination?: string;
  className?: string;
  dark?: boolean;
};

export function LanguageSwitcher({
  locale,
  destination,
  className,
  dark = false,
}: LanguageSwitcherProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const nextLocale: Locale = locale === 'es' ? 'en' : 'es';
  const nextLabel = nextLocale === 'en' ? 'English' : 'Español';

  function changeLanguage() {
    startTransition(async () => {
      await saveLocalePreference(nextLocale);

      if (destination) {
        // Keep the section a visitor was reading when changing language in
        // the footer. `hash` cannot be known while rendering on the server.
        router.push(`${destination}${window.location.hash}`);
        return;
      }

      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={changeLanguage}
      disabled={isPending}
      aria-label={locale === 'es' ? 'Cambiar idioma a inglés' : 'Change language to Spanish'}
      className={cn(
        'inline-flex items-center gap-2 border px-3 py-2 font-mono text-[0.625rem] font-medium uppercase tracking-[0.14em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60',
        dark
          ? 'border-white/20 text-bg-primary/70 hover:border-champagne hover:text-bg-primary focus-visible:outline-champagne'
          : 'border-border text-text-secondary hover:border-champagne-dark hover:text-text-primary focus-visible:outline-champagne-dark',
        className,
      )}
    >
      <span aria-hidden>{locale === 'es' ? 'ES' : 'EN'}</span>
      <span>{isPending ? '…' : nextLabel}</span>
    </button>
  );
}
