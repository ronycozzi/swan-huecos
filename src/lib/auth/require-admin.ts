import { auth } from '@/auth';

/**
 * Middleware already blocks unauthenticated page loads, but Server Actions
 * are independently invokable — an admin-only mutation must check the
 * session itself, not rely solely on the page never rendering the button.
 */
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('No autorizado');
  return session.user;
}
