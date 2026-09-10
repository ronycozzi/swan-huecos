import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';

import { authConfig } from '@/auth.config';
import { db } from '@/lib/db';
import { clearRateLimit, rateLimit } from '@/lib/rate-limit';
import { LOGIN_RATE_LIMIT, loginNamespaceFor } from '@/lib/auth/login-rate-limit';
import { BCRYPT_COST, MAX_PASSWORD_BYTES } from '@/lib/validation/password';

const MAX_EMAIL_LENGTH = 254;

function getRequestIp(request: Request | undefined): string {
  const forwarded = request?.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request?.headers.get('x-real-ip') ?? 'unknown';
}

// Compared against with `bcrypt.compare` whenever no matching user exists,
// so a "no such email" response takes roughly as long as a "wrong password"
// one — without this, skipping straight to `return null` on a missed
// lookup is measurably faster than the real-user path (which always pays
// for a bcrypt hash comparison), letting an attacker enumerate valid admin
// emails purely from response timing even though both cases return the
// same generic error text.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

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
        const emailRaw = typeof credentials?.email === 'string' ? credentials.email : undefined;
        const password =
          typeof credentials?.password === 'string' ? credentials.password : undefined;
        if (!emailRaw || !password) return null;
        // Reject oversized values before a DB lookup or bcrypt work. bcrypt
        // ignores bytes after 72, so visibly different long passwords must
        // not authenticate as the same password.
        if (
          emailRaw.length > MAX_EMAIL_LENGTH ||
          Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
        ) {
          return null;
        }
        // Normalized before BOTH the rate-limit key and the DB lookup —
        // without this, "Admin@x.com" and "admin@x.com" got independent
        // rate-limit buckets (bypassing the 5-attempts/15min cap by
        // rotating case/whitespace) while only ever matching one real,
        // exact-case row in Postgres (case-sensitive by default).
        const email = emailRaw.trim().toLowerCase();

        // Keyed by IP+email, not IP alone — one attacker guessing many
        // emails from one IP still gets throttled per-email, and one IP
        // shared by many legitimate users (NAT, office network) doesn't
        // lock everyone out over one person's typos.
        const ip = getRequestIp(request);
        // The counting side of the throttle. login/actions.ts peeks at this
        // same key beforehand so the UI can say "too many attempts" instead
        // of "wrong password" — returning null here is indistinguishable
        // from bad credentials by the time next-auth is done with it.
        if (
          !(await rateLimit(`login:${ip}:${email}`, LOGIN_RATE_LIMIT.attempts, LOGIN_RATE_LIMIT.windowMs, {
            namespace: loginNamespaceFor(ip),
            maxKeys: LOGIN_RATE_LIMIT.maxEmailsPerIp,
          }))
        ) {
          return null;
        }

        const user = await db.user.findUnique({ where: { email } });
        if (!user || !user.active) {
          await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
          return null;
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        // The bucket measures failed authentication, not normal panel use.
        // Without clearing it here, every successful login consumed one of
        // the five attempts and a legitimate admin reopening the panel five
        // times was locked out for fifteen minutes.
        await clearRateLimit(`login:${ip}:${email}`, { namespace: loginNamespaceFor(ip) });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  // jwt/session live in auth.config.ts so the Edge proxy sees `user.role`
  // too — without that, role could only be enforced in Server Actions, not
  // at the routing layer.
});
