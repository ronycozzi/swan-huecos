import { Prisma } from '@/generated/prisma/client';

/**
 * True when Postgres refused a transaction because it could not be
 * serialized (SQLSTATE 40001) — i.e. somebody else won the race.
 *
 * Checking `PrismaClientKnownRequestError.code === 'P2034'` is NOT enough,
 * which is the whole reason this helper exists. Measured against this
 * project's own database, running six concurrent Serializable transactions
 * over the same rows, six rounds:
 *
 *     22 × DriverAdapterError (name: "TransactionWriteConflict")
 *      7 × PrismaClientKnownRequestError code=P2034
 *
 * The shape depends on WHEN Postgres notices. A conflict detected while a
 * statement runs comes back through Prisma's error mapping as P2034. One
 * detected at COMMIT — the more common case — is raised by @prisma/adapter-pg
 * itself and passed through untouched, so `instanceof
 * PrismaClientKnownRequestError` is false and a `code` check sees
 * `undefined`.
 *
 * Three quarters of real conflicts therefore slipped past the P2034 checks
 * in booking.ts and were rethrown as unhandled errors. The booking flow
 * caught them one level up and told the client "No pudimos conectar con el
 * servidor. Revisá tu conexión" — a network problem, for what was actually
 * another client taking the slot a millisecond earlier.
 */
export function isSerializationFailure(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === 'P2034';
  }

  if (typeof error !== 'object' || error === null) return false;
  if ((error as { name?: unknown }).name !== 'DriverAdapterError') return false;

  // The adapter puts the kind in the message, and (depending on version) in
  // a structured cause. Accept either rather than depending on one shape.
  const message = String((error as { message?: unknown }).message ?? '');
  const cause = (error as { cause?: { kind?: unknown } }).cause;
  return message.includes('TransactionWriteConflict') || cause?.kind === 'TransactionWriteConflict';
}

/**
 * True for a unique-constraint violation. In the booking paths this means
 * the hand-written partial unique index on Appointment rejected an exact
 * duplicate slot — a conflict, not a bug.
 */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function uniqueViolationFields(error: unknown): string[] {
  if (!isUniqueViolation(error)) return [];

  const knownError = error as Prisma.PrismaClientKnownRequestError;
  const adapter = knownError.meta?.driverAdapterError as
    | { cause?: { constraint?: { fields?: unknown } } }
    | undefined;
  const fields = adapter?.cause?.constraint?.fields;
  return Array.isArray(fields) ? fields.map((field) => String(field).replaceAll('"', '')) : [];
}

/** A random public booking code collided, which is retryable and is not a busy slot. */
export function isPublicCodeCollision(error: unknown): boolean {
  return uniqueViolationFields(error).includes('publicCode');
}

/** Either of the two ways a slot race can surface. */
export function isSlotRace(error: unknown): boolean {
  return (isUniqueViolation(error) && !isPublicCodeCollision(error)) || isSerializationFailure(error);
}

/** Re-run the whole transaction with a fresh public code after the rare code collision. */
export async function retryOnPublicCodeCollision<T>(
  run: () => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (attempt >= maxAttempts || !isPublicCodeCollision(error)) throw error;
    }
  }
}

/**
 * Re-runs a Serializable transaction when Postgres aborts it for
 * serialization reasons.
 *
 * SSI is conservative: it aborts on a read/write dependency even when the
 * outcome would have been perfectly valid. Two clients booking DIFFERENT
 * slots, or the same slot with different professionals, can make each other
 * fail. Without a retry the loser was told "Ese horario se acaba de ocupar"
 * and sent back to a grid where the slot was still green — the screen
 * contradicting itself.
 *
 * Retrying is the standard answer, and it is safe here because these
 * transactions have no external side effects: the hold delete, the client
 * upsert and the appointment insert all roll back together, and
 * notifications are only written after a commit. A REAL conflict is not
 * retried into submission either — SlotConflictError and the unique-index
 * violation are not serialization failures, so they propagate on the first
 * attempt.
 */
export async function retryOnSerializationFailure<T>(
  run: () => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (attempt >= maxAttempts || !isSerializationFailure(error)) throw error;
      // Small increasing pause so the retries don't collide the same way.
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt));
    }
  }
}
