'use client';

import { useCallback } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

type Changes = Record<string, string | undefined>;

/**
 * Los filtros viven en la URL: el link se puede compartir y "atrás" vuelve al
 * filtro anterior.
 *
 * Usa `history` directo, que Next mantiene sincronizado con `useSearchParams`,
 * porque los datos los pide el cliente: pasar por el router volvería a
 * renderizar la página entera en el servidor en cada cambio.
 */
export function useUrlState() {
  const params = useSearchParams();
  const pathname = usePathname();

  const setParams = useCallback(
    (changes: Changes, mode: 'push' | 'replace' = 'push') => {
      const next = new URLSearchParams(window.location.search);
      for (const [name, value] of Object.entries(changes)) {
        if (value) next.set(name, value);
        else next.delete(name);
      }
      const query = next.toString();
      const url = query ? `${pathname}?${query}` : pathname;
      if (mode === 'push') window.history.pushState(null, '', url);
      else window.history.replaceState(null, '', url);
    },
    [pathname],
  );

  return { params, setParams };
}
