'use client';

import { useCallback, useEffect, useState } from 'react';
import type { z } from 'zod';

import { messageOf, request } from '@/lib/gaps/client';

type Settled<T> = { key: string; data?: T; error?: string };

/**
 * Pide datos y dice si está cargando, si falló o qué trajo.
 *
 * Respuestas viejas: al seguir escribiendo en el buscador cambia la `url`, y
 * React ejecuta la limpieza del efecto anterior. Ahí se corta el pedido viejo
 * y además `current` queda en false: si esa respuesta llega igual, más tarde
 * que la nueva, no pisa nada.
 *
 * `loading` no se guarda, se deduce: está cargando mientras lo último que
 * terminó no sea lo que se está pidiendo ahora. Los datos anteriores se siguen
 * devolviendo, así la lista no parpadea en cada letra.
 */
export function useRequest<T extends z.ZodType>(url: string, schema: T) {
  const [round, setRound] = useState(0);
  const key = `${round} ${url}`;
  const [settled, setSettled] = useState<Settled<z.output<T>>>({ key: '' });

  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    request(url, schema, { signal: controller.signal }).then(
      (data) => {
        if (current) setSettled({ key, data });
      },
      (error: unknown) => {
        if (current) setSettled({ key, error: messageOf(error) });
      },
    );
    return () => {
      current = false;
      controller.abort();
    };
  }, [url, schema, key]);

  const reload = useCallback(() => setRound((value) => value + 1), []);
  const loading = settled.key !== key;
  return { data: settled.data, error: loading ? undefined : settled.error, loading, reload };
}
