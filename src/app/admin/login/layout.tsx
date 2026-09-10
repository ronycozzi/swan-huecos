import type { ReactNode } from 'react';
import type { Metadata } from 'next';

import { auth } from '@/auth';
import { adminSignOut } from '@/app/admin/(panel)/actions';
import { siteContent } from '@/lib/data/site-content';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import { LocaleProvider } from '@/components/i18n/locale-provider';
import { LanguageSwitcher } from '@/components/i18n/language-switcher';

// The login form is a client component. This layout keeps the whole route out
// of search results (same as the rest of /admin), and handles the one case
// the form can't speak to: a signed-in user without admin access.
export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return {
    title: t('Acceso al panel', 'Admin sign in'),
    robots: { index: false, follow: false },
  };
}

export default async function AdminLoginLayout({ children }: { children: ReactNode }) {
  const [session, locale] = await Promise.all([auth(), getLocalePreference()]);
  const { text: t } = getAdminMessages(locale);
  const signedInWithoutAccess = Boolean(session?.user) && session?.user?.role !== 'admin';

  if (signedInWithoutAccess) {
    // Without this, such a user just saw an empty login form while already
    // holding a valid session — no explanation, and no way to sign out,
    // because the only sign-out control lives inside the admin panel layout
    // they're not allowed to render.
    return (
      <LocaleProvider locale={locale}>
        <div className="flex min-h-screen items-center justify-center bg-bg-secondary px-4">
          <div className="w-full max-w-sm border border-border bg-surface-solid p-8">
            <p className="font-display text-2xl font-medium text-text-primary">
              {siteContent.brand.name}
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              {t('Panel administrativo', 'Admin panel')}
            </p>

            <p
              role="alert"
              className="mt-6 border border-warning/30 bg-warning-surface px-3.5 py-2.5 text-sm text-warning"
            >
              {t('Iniciaste sesión como ', 'You are signed in as ')}
              <strong>{session?.user?.email}</strong>
              {t(
                ', pero esa cuenta no tiene permisos de administración. Pedí que te asignen el rol de administradora, o cerrá sesión para entrar con otra cuenta.',
                ', but that account does not have admin access. Ask to be assigned the administrator role, or sign out to use another account.',
              )}
            </p>

            <form action={adminSignOut} className="mt-6">
              <button
                type="submit"
                className="w-full border border-border px-4 py-2.5 font-body text-sm text-text-secondary transition-colors hover:border-champagne-dark hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
              >
                {t('Cerrar sesión', 'Sign out')}
              </button>
            </form>
            <LanguageSwitcher locale={locale} className="mt-4 w-full justify-center" />
          </div>
        </div>
      </LocaleProvider>
    );
  }

  return <LocaleProvider locale={locale}>{children}</LocaleProvider>;
}
