'use client';

import { useEffect, useRef } from 'react';

import { useLocale } from '@/components/i18n/locale-provider';
import { useToast } from '@/components/ui/toast';

/**
 * Fires a success toast once per completed pending→idle transition with no
 * error — for `useActionState`-driven forms whose action returns `undefined`
 * on success (no data to carry back), where the only other signal was the
 * button reverting from "Guardando…" to "Guardar" with nothing confirming
 * the save actually landed.
 */
export function useSaveToast(isPending: boolean, error: string | undefined) {
  const locale = useLocale();
  const showToast = useToast();
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !isPending && !error) {
      showToast({
        tone: 'success',
        message: locale === 'en' ? 'Changes saved.' : 'Cambios guardados.',
      });
    }
    wasPending.current = isPending;
  }, [isPending, error, locale, showToast]);
}
