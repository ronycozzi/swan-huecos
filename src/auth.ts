import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';

import { authConfig } from '@/auth.config';
import { db } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';

function getRequestIp(request: Request | undefined): string {
  const forwarded = request?.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request?.headers.get('x-real-ip') ?? 'unknown';
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  session: { strategy: 'jwt' },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Contraseña', type: 'password' },
      },
      authorize: async (credentials, request) => {
        const email = typeof credentials?.email === 'string' ? credentials.email : undefined;
        const password =
          typeof credentials?.password === 'string' ? credentials.password : undefined;
        if (!email || !password) return null;

        // Keyed by IP+email, not IP alone — one attacker guessing many
        // emails from one IP still gets throttled per-email, and one IP
        // shared by many legitimate users (NAT, office network) doesn't
        // lock everyone out over one person's typos.
        const ip = getRequestIp(request);
        if (!rateLimit(`login:${ip}:${email}`, 5, 15 * 60_000)) return null;

        const user = await db.user.findUnique({ where: { email } });
        if (!user || !user.active) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as import('@/generated/prisma/client').StaffRole;
      return session;
    },
  },
});
