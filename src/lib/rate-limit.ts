/**
 * Fixed-window in-memory rate limiter — sufficient for this app's current
 * single-instance deployment target. A multi-instance deployment would need
 * a shared store (e.g. Redis) instead; this is a documented scope boundary,
 * not a silent assumption (see docs/despliegue.md).
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

const MAX_TRACKED_KEYS = 5000;

function prune(now: number) {
  if (buckets.size < MAX_TRACKED_KEYS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt < now) buckets.delete(key);
  }
}

/** Returns true if the action under `key` is allowed, false if the limit was hit. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  prune(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}
