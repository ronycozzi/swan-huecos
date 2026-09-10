import { cache } from 'react';

import { auth } from '@/auth';
import { db } from '@/lib/db';

/** A stale or revoked JWT is an authentication outcome, not an app crash. */
export class UnauthorizedAdminError extends Error {
  constructor() {
    super('No autorizado');
    this.name = 'UnauthorizedAdminError';
  }
}

/**
 * Memoizado por request con el `cache()` de React.
 *
 * Cada query del panel llama a `requireAdmin()` por su cuenta, que es lo
 * correcto —cada una tiene que guardarse sola— pero sin memoizar eso son
 * tantos descifrados de JWT y tantos SELECT idénticos sobre `User` como
 * llamadas haya: contadas, siete en /admin/horarios, cinco en
 * /admin/calendario, cuatro en /admin/reservas, todas en el mismo render y
 * con el mismo resultado. `cache()` las colapsa en una sin cambiar el
 * comportamiento: el alcance es el request, así que sigue revalidándose
 * contra la base en cada navegación (rol, `active`, `sessionVersion`).
 */
const activeAdminFromSession = cache(async () => {
  const session = await auth();
  if (
    !session?.user?.id ||
    session.user.role !== 'admin' ||
    !Number.isInteger(session.user.sessionVersion)
  ) {
    return null;
  }

  return db.user.findFirst({
    where: {
      id: session.user.id,
      role: 'admin',
      active: true,
      sessionVersion: session.user.sessionVersion,
    },
    select: { id: true, email: true, name: true, role: true, sessionVersion: true },
  });
});

/**
 * Proxy (proxy.ts) already blocks unauthenticated page loads under /admin,
 * but Server Actions are independently invokable — an admin-only mutation
 * must check the session itself, not rely solely on the page never
 * rendering the button.
 *
 * The schema models `StaffRole { admin, staff }` with `User.role` defaulting
 * to `staff`; this enforces that split (previously it only checked that a
 * session existed, so a `staff` account had full `admin` power). The seeded
 * admin is `role: 'admin'`, so this doesn't lock out the real operator.
 */
export async function requireAdmin() {
  const user = await activeAdminFromSession();
  if (!user) {
    throw new UnauthorizedAdminError();
  }
  return user;
}

/** Non-throwing variant — returns whether the current session is an admin. */
export async function isAdminSession(): Promise<boolean> {
  return Boolean(await activeAdminFromSession());
}
