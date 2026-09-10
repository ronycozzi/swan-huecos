'use server';

import bcrypt from 'bcryptjs';

import { signOut } from '@/auth';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { rateLimit, subjectNamespace } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/request-ip';
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_BYTES } from '@/lib/validation/password';
import { BCRYPT_COST } from '@/lib/validation/password';

/**
 * The product had no way to set an admin password. `prisma/seed.ts` was the
 * only writer of `User`, its password is published in the README, and its
 * upsert uses `update: {}` — so re-running the seed does NOT reset it
 * either. A real deploy therefore had exactly one reachable account, with a
 * public password and no path to change it from anywhere.
 *
 * This closes the day-to-day half. The first-account half (a fresh
 * database, nobody able to log in yet) is `scripts/set-admin-password.ts`,
 * which runs from the server shell.
 */
export async function changeOwnPassword(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  // Throttled per account, not per IP: the attack this blocks is someone
  // sitting at an unlocked, already-authenticated panel guessing the
  // current password to take the account over.
  const ip = await getClientIp();
  if (
    !(await rateLimit(`password-change:${user.id}:${ip}`, 5, 15 * 60_000, {
      namespace: subjectNamespace('password-change', user.id),
    }))
  ) {
    return 'Demasiados intentos. Esperá unos minutos y volvé a probar.';
  }

  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (Buffer.byteLength(currentPassword, 'utf8') > MAX_PASSWORD_BYTES) {
    return 'La contraseña actual no es correcta.';
  }

  if (!currentPassword || !newPassword) return 'Completá los dos campos de contraseña.';
  if (newPassword !== confirmPassword) return 'La nueva contraseña y su confirmación no coinciden.';
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return `La nueva contraseña tiene que tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (Buffer.byteLength(newPassword, 'utf8') > MAX_PASSWORD_BYTES) {
    return 'La nueva contraseña es demasiado larga (máximo 72 bytes).';
  }
  if (newPassword === currentPassword) {
    return 'La nueva contraseña tiene que ser distinta de la actual.';
  }

  // Re-read from the DB rather than trusting the JWT: sessions carry no
  // per-request check, so the row could be gone or deactivated since login.
  const row = await db.user.findUnique({ where: { id: user.id } });
  if (!row || !row.active) return 'Tu cuenta ya no está activa. Volvé a iniciar sesión.';

  const currentIsValid = await bcrypt.compare(currentPassword, row.passwordHash);
  if (!currentIsValid) return 'La contraseña actual no es correcta.';

  const updated = await db.user.updateMany({
    // Compare-and-update: a recovery command or another tab may rotate the
    // password after the bcrypt comparison above. Matching both values
    // prevents this stale request from silently overwriting the newer key.
    where: {
      id: row.id,
      passwordHash: row.passwordHash,
      sessionVersion: user.sessionVersion,
    },
    data: {
      passwordHash: await bcrypt.hash(newPassword, BCRYPT_COST),
      sessionVersion: { increment: 1 },
    },
  });
  if (updated.count === 0) {
    return 'La contraseña o la sesión cambiaron mientras guardabas. Ingresá nuevamente e intentá otra vez.';
  }

  // Never log the password itself, not even its length.
  await logAudit(row.id, 'user.password_changed', 'User', row.id);

  // Clear this browser's now-stale cookie too. Other browsers keep their
  // JWT, but requireAdmin rejects it because its sessionVersion is old.
  await signOut({ redirectTo: '/admin/login' });
}
