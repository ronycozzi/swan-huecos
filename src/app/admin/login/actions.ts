'use server';

import { AuthError } from 'next-auth';

import { signIn } from '@/auth';
import { isRateLimited } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/request-ip';
import { LOGIN_RATE_LIMIT, loginNamespaceFor } from '@/lib/auth/login-rate-limit';
import { safeAdminCallbackUrl } from '@/lib/auth/safe-admin-callback';
import { MAX_PASSWORD_BYTES } from '@/lib/validation/password';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

const MAX_EMAIL_LENGTH = 254;

export async function loginAction(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase();
  const password = String(formData.get('password') ?? '');

  if (email.length > MAX_EMAIL_LENGTH || Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return t('Email o contraseña incorrectos.', 'Incorrect email or password.');
  }

  /**
   * Peeked BEFORE signIn, and without consuming an attempt.
   *
   * `authorize()` throttles by returning null, which next-auth surfaces as
   * a plain AuthError — identical to a wrong password. So the owner who
   * mistyped five times then entered the CORRECT password was told it was
   * wrong, for fifteen minutes, with no indication anything was throttled.
   * There is no password recovery in the app (/admin/cuenta needs the
   * current password; the only reset is `npm run admin:password` on the
   * server), so "incorrect" is a conclusion she has no way out of.
   *
   * The check inside `authorize` stays: it is the one that actually counts
   * attempts, and it still covers direct POSTs that never reach this action.
   */
  if (email) {
    const ip = await getClientIp();
    if (
      await isRateLimited(`login:${ip}:${email}`, LOGIN_RATE_LIMIT.attempts, {
        namespace: loginNamespaceFor(ip),
        maxKeys: LOGIN_RATE_LIMIT.maxEmailsPerIp,
      })
    ) {
      return t(
        `Demasiados intentos fallidos. Esperá ${LOGIN_RATE_LIMIT.windowMinutes} minutos y volvé a probar — la contraseña puede ser correcta.`,
        `Too many failed attempts. Wait ${LOGIN_RATE_LIMIT.windowMinutes} minutes and try again — your password may be correct.`,
      );
    }
  }

  try {
    await signIn('credentials', {
      email,
      password,
      redirectTo: safeAdminCallbackUrl(formData.get('callbackUrl')),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return t('Email o contraseña incorrectos.', 'Incorrect email or password.');
    }
    throw error;
  }
}
