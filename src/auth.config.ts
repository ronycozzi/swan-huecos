import type { NextAuthConfig } from 'next-auth';

/**
 * Edge-safe subset of the auth config — no Prisma, no bcrypt. Middleware
 * runs on the Edge runtime and can't load Node-only modules; the actual
 * Credentials provider (which needs both) lives in auth.ts and is only ever
 * evaluated in Node runtime contexts (Server Actions, the API route).
 */
export const authConfig: NextAuthConfig = {
  pages: { signIn: '/admin/login' },
  // Local dev runs on a different port every restart (no fixed NEXTAUTH_URL).
  // Revisit before a real production deploy with a stable host.
  trustHost: true,
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = Boolean(auth?.user);
      const isLoginPage = request.nextUrl.pathname === '/admin/login';

      if (isLoggedIn && isLoginPage) {
        return Response.redirect(new URL('/admin', request.nextUrl));
      }
      if (!isLoggedIn && !isLoginPage) return false;
      return true;
    },
  },
};
