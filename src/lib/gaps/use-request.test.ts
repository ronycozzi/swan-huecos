// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { useRequest } from '@/lib/gaps/use-request';

const schema = z.array(z.string());

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('si las respuestas llegan en desorden, queda la de la última búsqueda', async () => {
  // Este fetch ignora el corte a propósito: es el peor caso, en el que la
  // respuesta vieja llega igual y además llega última.
  const answer = new Map<string, (response: Response) => void>();
  vi.stubGlobal(
    'fetch',
    (url: string) => new Promise<Response>((resolve) => answer.set(url, resolve)),
  );
  const respond = (url: string, names: string[]) =>
    act(async () => answer.get(url)?.(Response.json(names)));

  const { result, rerender } = renderHook(({ url }) => useRequest(url, schema), {
    initialProps: { url: '/espera?buscar=so' },
  });
  rerender({ url: '/espera?buscar=sofia' });

  await respond('/espera?buscar=sofia', ['Sofía']);
  await respond('/espera?buscar=so', ['Sofía', 'Sol', 'Sonia']);

  expect(result.current.data).toEqual(['Sofía']);
  expect(result.current.loading).toBe(false);
});

it('si falla da un mensaje, y se puede reintentar', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('sin red'))
      .mockResolvedValueOnce(Response.json(['Ana'])),
  );

  const { result } = renderHook(() => useRequest('/espera', schema));
  await waitFor(() => expect(result.current.error).toBe('No hay conexión con el servidor.'));

  act(() => result.current.reload());
  await waitFor(() => expect(result.current.data).toEqual(['Ana']));
  expect(result.current.error).toBeUndefined();
});
