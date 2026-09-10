import type { NextAuthConfig } from 'next-auth';

/**
 * Edge-safe subset of the auth config — no Prisma, no bcrypt. Proxy
 * (proxy.ts) runs on the Edge runtime and can't load Node-only modules; the
 * actual Credentials provider (which needs both) lives in auth.ts and is
 * only ever evaluated in Node runtime contexts (Server Actions, the API
 * route).
 *
 * The `jwt`/`session` callbacks live HERE, not in auth.ts, even though only
 * auth.ts mints tokens. Reason: `authorized()` below runs with whatever
 * session the config it was built from produces. With the callbacks defined
 * only in auth.ts, `auth.user.role` was `undefined` inside the proxy, so
 * role could not be enforced at the routing layer at all — and a naive
 * check there would have locked out every user including the real admin.
 * They are pure field copies with no Node dependencies, so they are safe on
 * the Edge.
 */
export const authConfig: NextAuthConfig = {
  pages: { signIn: '/admin/login' },
  // Local dev runs on a different port every restart (no fixed NEXTAUTH_URL).
  // Set AUTH_URL in production — see docs/despliegue.md §3.
  trustHost: true,
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as import('@/generated/prisma/client').StaffRole;
      session.user.sessionVersion = token.sessionVersion as number;
      return session;
    },
    authorized({ auth, request }) {
      const isAdmin = auth?.user?.role === 'admin';
      const isLoginPage = request.nextUrl.pathname === '/admin/login';

      // Always leave the login route reachable. The Edge proxy can see the
      // role stored in a JWT, but it cannot compare sessionVersion with
      // Postgres. Redirecting an apparently-admin token away from login
      // could therefore trap a revoked session in /admin -> error -> login
      // -> /admin. A fresh sign-in safely replaces either a stale admin JWT
      // or a non-admin JWT; protected data remains guarded by requireAdmin.
      if (isLoginPage) return true;
      // Role is checked at the routing layer, not just in the actions.
      // `requireAdmin()` guards every mutation, but nothing guarded page
      // RENDERS — so a `staff` account (the schema default for User.role)
      // could load /admin/reservas and read every client's name and phone,
      // and only discovered it lacked permission when a button threw into
      // the generic error boundary.
      return isAdmin;
    },
  },
};
