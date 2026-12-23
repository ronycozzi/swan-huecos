import type { z } from 'zod';

import { apiErrorSchema } from '@/lib/gaps/schema';

export class RequestError extends Error {
  constructor(
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'RequestError';
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Ver SIMULATE_FAILURE_HEADER en http.ts. */
  simulateFailure?: boolean;
};

/**
 * Pide a la API y comprueba que la respuesta tenga la forma acordada. Lo que
 * vuelve de la red es `unknown` hasta que el esquema dice qué es.
 */
export async function request<T extends z.ZodType>(
  url: string,
  schema: T,
  { method = 'GET', body, signal, simulateFailure }: Options = {},
): Promise<z.output<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal,
      // Un cambio se muestra antes de que el servidor conteste. Si en ese momento
      // se cambia de pantalla, el pedido tiene que llegar igual.
      keepalive: method !== 'GET',
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(simulateFailure ? { 'x-simular-fallo': '1' } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new RequestError('No hay conexión con el servidor.');
  }

  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = apiErrorSchema.safeParse(json);
    throw failure.success
      ? new RequestError(failure.data.error, failure.data.fields)
      : new RequestError('Algo falló de nuestro lado. Probá de nuevo.');
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new RequestError('El servidor respondió algo que no esperábamos.');
  return parsed.data;
}

export function messageOf(error: unknown): string {
  return error instanceof RequestError
    ? error.message
    : 'Algo falló de nuestro lado. Probá de nuevo.';
}
