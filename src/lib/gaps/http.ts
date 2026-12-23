import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';

import { requireAdmin, UnauthorizedAdminError } from '@/lib/auth/require-admin';
import { GapError } from '@/lib/gaps/mutations';
import { fieldErrors, type ApiError } from '@/lib/gaps/schema';

type Admin = Awaited<ReturnType<typeof requireAdmin>>;

/** Pide que el próximo cambio falle, para mostrar cómo se deshace en pantalla. */
export const SIMULATE_FAILURE_HEADER = 'x-simular-fallo';

function fail(status: number, body: ApiError): Response {
  return Response.json(body, { status });
}

/** Un POST que llega desde otro sitio trae la cookie de sesión pero otro origen. */
function isCrossSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  return origin !== null && new URL(origin).host !== request.headers.get('host');
}

export class InvalidBodyError extends Error {
  constructor(readonly fields: Record<string, string>) {
    super('Revisá los datos marcados.');
  }
}

/** Valida el cuerpo con el mismo esquema que usó el formulario. */
export async function readBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.output<T>> {
  const body: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) throw new InvalidBodyError(fieldErrors(parsed.error));
  return parsed.data;
}

/** Sesión, origen y traducción de errores: lo que toda ruta del panel repite. */
export async function adminRoute(
  request: Request,
  run: (admin: Admin) => Promise<unknown>,
): Promise<Response> {
  const isWrite = request.method !== 'GET';
  try {
    const admin = await requireAdmin();
    if (isWrite && isCrossSite(request)) return fail(403, { error: 'Origen no permitido.' });
    if (
      isWrite &&
      process.env.NODE_ENV !== 'production' &&
      request.headers.get(SIMULATE_FAILURE_HEADER) === '1'
    ) {
      return fail(500, { error: 'Falla simulada: el servidor no guardó el cambio.' });
    }

    const result = await run(admin);
    if (isWrite) {
      revalidatePath('/admin');
      revalidatePath('/admin/calendario');
      revalidatePath('/admin/reservas');
    }
    return Response.json(result);
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return fail(401, { error: 'Tu sesión terminó. Volvé a entrar.' });
    }
    if (error instanceof InvalidBodyError) {
      return fail(400, { error: error.message, fields: error.fields });
    }
    if (error instanceof GapError) return fail(error.status, { error: error.message });
    console.error('[huecos]', error);
    return fail(500, { error: 'Algo falló de nuestro lado. Probá de nuevo.' });
  }
}
