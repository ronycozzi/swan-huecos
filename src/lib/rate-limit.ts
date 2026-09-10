import 'server-only';

import { createHash } from 'node:crypto';

import { db } from '@/lib/db';

type Bucket = { count: number; resetAt: number };

const DEFAULT_MAX_KEYS_PER_NAMESPACE = 2000;
const fallbackNamespaces = new Map<string, Map<string, Bucket>>();
const warnedFallback = new Set<string>();

function namespaceOf(key: string, override?: string): string {
  if (override) return sanitizeNamespace(override);
  const separator = key.indexOf(':');
  return sanitizeNamespace(separator === -1 ? key : key.slice(0, separator));
}

/**
 * El namespace es una columna `VarChar(64)` y además la unidad del tope de
 * claves, así que tiene que ser corto y estable. Los dos puntos se sacan
 * porque son el separador que usa `namespaceOf` para derivarlo de la clave:
 * dejarlos en un namespace explícito haría que dos formas distintas de pedir
 * lo mismo cayeran en cubos distintos.
 */
function sanitizeNamespace(value: string): string {
  return value.replaceAll(':', '-').slice(0, 64);
}

/**
 * Namespace de un limitador acotado a UN sujeto (una IP, una cuenta).
 *
 * El tope de claves por namespace existe para acotar el crecimiento de la
 * tabla, pero al llenarse DENIEGA cualquier clave nueva. Mientras el
 * namespace se derivaba del prefijo (`slots`, `hold`, `booking`), ese cupo
 * era un recurso compartido con desconocidos: 2000 IPs distintas en una
 * ventana de 60 segundos y el sitio dejaba de mostrarle horarios a toda
 * visitante nueva, mientras las repetidas seguían entrando. Es exactamente
 * la misma forma del bloqueo del panel que ya se arregló, movida al flujo
 * público — y en el link de la bio de Instagram, "no hay horarios" es el
 * peor modo de falla posible.
 *
 * Con un namespace por sujeto, el cupo pasa a ser propio: llenarlo sólo se
 * castiga a sí mismo, que es lo que uno quiere de un límite.
 *
 * Hash y no el sujeto en claro por dos razones concretas: un IPv6 trae `:`,
 * que es el separador con el que se derivan las claves, y una dirección
 * larga más el prefijo desbordaría los 64 caracteres de la columna. De paso
 * evita guardar IPs y emails en claro, igual que `hashKey`.
 */
export function subjectNamespace(prefix: string, subject: string): string {
  return `${prefix}-${createHash('sha256').update(subject).digest('hex').slice(0, 24)}`;
}

export type RateLimitOptions = {
  maxKeys?: number;
  /**
   * Particiona el tope de claves. Ver `subjectNamespace`.
   *
   * Omitirlo deriva el namespace del prefijo de la clave, o sea que el cupo
   * se comparte con todo el mundo. Para cualquier limitador cuyo sujeto sea
   * una IP o una cuenta, pasalo: es la diferencia entre "te frenás vos" y
   * "frenás a todos".
   */
  namespace?: string;
};

function hashKey(key: string): string {
  // Emails and IP addresses are useful as limiter subjects, but there is no
  // reason to store that personal data in plain text in another table.
  return createHash('sha256').update(key).digest('hex');
}

function fallbackRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  maxKeys: number,
  namespace: string,
): boolean {
  const now = Date.now();
  let buckets = fallbackNamespaces.get(namespace);
  if (!buckets) {
    buckets = new Map();
    fallbackNamespaces.set(namespace, buckets);
  }

  const bucket = buckets.get(key);
  if (bucket && bucket.resetAt >= now) {
    if (bucket.count >= limit) return false;
    bucket.count += 1;
    return true;
  }

  if (buckets.size >= maxKeys) {
    for (const [existingKey, existing] of buckets) {
      if (existing.resetAt < now) buckets.delete(existingKey);
    }
  }
  if (buckets.size >= maxKeys) return false;

  buckets.set(key, { count: 1, resetAt: now + windowMs });
  return true;
}

function fallbackIsLimited(key: string, limit: number, maxKeys: number, namespace: string): boolean {
  const buckets = fallbackNamespaces.get(namespace);
  if (!buckets) return false;
  const now = Date.now();
  // `isRateLimited` is used before the login action consumes an attempt. If
  // this fallback only looked at `buckets.size`, an outage plus 40 distinct
  // emails filled the namespace permanently: expired entries were never
  // touched because the preflight returned early. Prune before checking the
  // capacity, just like fallbackRateLimit does on its counting path.
  for (const [existingKey, existing] of buckets) {
    if (existing.resetAt < now) buckets.delete(existingKey);
  }
  const bucket = buckets.get(key);
  if (bucket && bucket.resetAt >= now) return bucket.count >= limit;
  return buckets.size >= maxKeys;
}

function reportFallback(namespace: string, error: unknown) {
  if (warnedFallback.has(namespace)) return;
  warnedFallback.add(namespace);
  console.error(
    `[rate-limit] PostgreSQL no disponible para "${namespace}"; se usa protección local temporal.`,
    error,
  );
}

/**
 * Shared fixed-window limiter.
 *
 * The namespace advisory lock makes the read/count/write sequence atomic
 * across every app instance. This matters on Vercel, where an in-memory Map
 * can disappear between requests or exist independently in many workers.
 *
 * El lock se toma sobre el NAMESPACE, así que su granularidad es la misma que
 * la del cupo. Mientras el namespace salía del prefijo, eso significaba que
 * todas las consultas de disponibilidad del sitio se serializaban contra un
 * único lock de Postgres: dos visitantes tocando fechas al mismo tiempo se
 * esperaban entre sí. Con un namespace por sujeto (ver ) el
 * lock pasa a ser por IP, que es exactamente el alcance en el que la
 * atomicidad hace falta y ninguno más.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  options: RateLimitOptions = {},
): Promise<boolean> {
  const maxKeys = options.maxKeys ?? DEFAULT_MAX_KEYS_PER_NAMESPACE;
  const namespace = namespaceOf(key, options.namespace);
  const keyHash = hashKey(key);
  const now = new Date();

  try {
    return await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${namespace}))`;
      await tx.rateLimitBucket.deleteMany({ where: { namespace, resetAt: { lt: now } } });

      const existing = await tx.rateLimitBucket.findUnique({ where: { keyHash } });
      if (existing) {
        if (existing.count >= limit) return false;
        await tx.rateLimitBucket.update({
          where: { keyHash },
          data: { count: { increment: 1 } },
        });
        return true;
      }

      const keysInNamespace = await tx.rateLimitBucket.count({ where: { namespace } });
      if (keysInNamespace >= maxKeys) return false;

      await tx.rateLimitBucket.create({
        data: { keyHash, namespace, count: 1, resetAt: new Date(now.getTime() + windowMs) },
      });
      return true;
    });
  } catch (error) {
    reportFallback(namespace, error);
    return fallbackRateLimit(key, limit, windowMs, maxKeys, namespace);
  }
}

/** Checks the shared state without consuming an attempt. */
export async function isRateLimited(
  key: string,
  limit: number,
  options: RateLimitOptions = {},
): Promise<boolean> {
  const maxKeys = options.maxKeys ?? DEFAULT_MAX_KEYS_PER_NAMESPACE;
  const namespace = namespaceOf(key, options.namespace);
  const keyHash = hashKey(key);
  const now = new Date();

  try {
    return await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${namespace}))`;
      await tx.rateLimitBucket.deleteMany({ where: { namespace, resetAt: { lt: now } } });
      const bucket = await tx.rateLimitBucket.findUnique({ where: { keyHash } });
      if (bucket) return bucket.count >= limit;
      return (await tx.rateLimitBucket.count({ where: { namespace } })) >= maxKeys;
    });
  } catch (error) {
    reportFallback(namespace, error);
    return fallbackIsLimited(key, limit, maxKeys, namespace);
  }
}

/** Clears a subject after a successful operation, such as a valid login. */
export async function clearRateLimit(key: string, options: RateLimitOptions = {}): Promise<void> {
  const namespace = namespaceOf(key, options.namespace);
  // Also clear a bucket created during a temporary database outage. A later
  // recovery must not leave the process-local fallback locking out somebody
  // whose successful operation already proved they are legitimate.
  fallbackNamespaces.get(namespace)?.delete(key);

  try {
    await db.rateLimitBucket.deleteMany({ where: { keyHash: hashKey(key), namespace } });
  } catch (error) {
    reportFallback(namespace, error);
  }
}
