import type { Metadata } from 'next';
import { auth } from '@/auth';
import { ChangePasswordForm } from '@/components/admin/change-password-form';
import { SEED_ADMIN_EMAIL } from '@/lib/launch-readiness';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Cuenta', 'Account') };
}

export default async function AdminCuentaPage() {
  const [session, locale] = await Promise.all([auth(), getLocalePreference()]);
  const { text: t } = getAdminMessages(locale);
  const email = session?.user?.email ?? '';
  const isSeedAccount = email.toLowerCase() === SEED_ADMIN_EMAIL;

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Cuenta', 'Account')}
      </h1>
      <p className="mt-1 text-sm text-text-secondary">
        {t('Sesión iniciada como ', 'Signed in as ')}
        <span className="font-medium text-text-primary">{email}</span>.
      </p>

      {isSeedAccount ? (
        <p
          role="alert"
          className="mt-6 max-w-2xl border border-danger/30 bg-danger-surface px-4 py-3 text-sm leading-relaxed text-danger"
        >
          {t(
            'Estás usando la cuenta de ejemplo que crea el seed. Su contraseña está publicada en el README y en la documentación de despliegue, así que cualquiera que vea el repositorio puede entrar. Cambiala acá antes de que el sitio esté online.',
            'You are using the sample account created by the seed. Its password is published in the README and deployment documentation, so anyone who can see the repository can sign in. Change it here before the site goes online.',
          )}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Cambiar contraseña', 'Change password')}
        </h2>
        <div className="mt-4 border border-border bg-surface-solid p-6">
          <p className="mb-4 max-w-md text-sm leading-relaxed text-text-secondary">
            {t(
              'Al guardarla, se cerrará la sesión en todos los dispositivos y tendrás que ingresar nuevamente con la nueva contraseña.',
              'Saving it signs you out on every device. You will need to sign in again with the new password.',
            )}
          </p>
          <ChangePasswordForm />
        </div>
      </section>

      <section className="mt-10 max-w-2xl">
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {t('Crear otra cuenta', 'Create another account')}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-text-secondary">
          {t(
            'Todavía no se pueden crear cuentas desde el panel. Para agregar una administradora nueva (o recuperar el acceso si perdiste la contraseña), desde el servidor:',
            'Accounts cannot be created from the panel yet. To add a new administrator (or restore access if you lost the password), run this from the server:',
          )}
        </p>
        {/* Wraps instead of scrolling. As an `overflow-x-auto` block it cut
            the command mid-token at 360px — a quarter of it hidden, no
            ellipsis, and `tabIndex={-1}` meant the scroll region wasn't even
            keyboard-reachable in Firefox or Safari. It exists to be copied,
            so all of it has to be on screen. */}
        <pre className="mt-3 whitespace-pre-wrap break-all border border-border bg-bg-secondary px-4 py-3 font-mono text-xs text-text-primary">
          npm run admin:password -- --email=alguien@dominio.com
        </pre>
        <p className="mt-3 text-sm leading-relaxed text-text-secondary">
          {t(
            'Crea la cuenta si no existe, o cambia su contraseña si ya existe. Si no le pasás una contraseña, genera una y la imprime una sola vez.',
            'It creates the account if it does not exist, or changes its password if it does. If you do not provide a password, it generates one and prints it only once.',
          )}
        </p>
      </section>
    </div>
  );
}
