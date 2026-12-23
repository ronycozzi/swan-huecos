import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { adminSignOut } from '@/app/admin/(panel)/actions';
import { countUnattendedStaffNotifications } from '@/lib/queries/admin-dashboard';
import { requireAdmin, UnauthorizedAdminError } from '@/lib/auth/require-admin';
import { AdminMobileNav } from '@/components/admin/admin-mobile-nav';
import { SidebarNav } from '@/components/admin/sidebar-nav';
import { ToastProvider } from '@/components/ui/toast';
import {
  IconDashboard,
  IconReservas,
  IconHuecos,
  IconCalendario,
  IconServicios,
  IconProfesionales,
  IconHorarios,
  IconContenido,
  IconPublicacion,
  IconCuenta,
} from '@/components/admin/nav-icons';
import { siteContent } from '@/lib/data/site-content';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import { LocaleProvider } from '@/components/i18n/locale-provider';
import { LanguageSwitcher } from '@/components/i18n/language-switcher';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  const panel = t('Panel', 'Admin');

  return {
    robots: { index: false, follow: false },
    title: {
      default: `${panel} · ${siteContent.brand.name}`,
      template: `%s · ${panel}`,
    },
  };
}

const ICON_CLASS = 'h-[18px] w-[18px]';

function navItemsFor(text: (spanish: string, english: string) => string) {
  return [
    {
      href: '/admin',
      label: text('Panel principal', 'Dashboard'),
      icon: <IconDashboard className={ICON_CLASS} />,
    },
    {
      href: '/admin/reservas',
      label: text('Reservas', 'Bookings'),
      icon: <IconReservas className={ICON_CLASS} />,
    },
    {
      href: '/admin/calendario',
      label: text('Calendario', 'Calendar'),
      icon: <IconCalendario className={ICON_CLASS} />,
    },
    {
      href: '/admin/huecos',
      label: text('Huecos', 'Open slots'),
      icon: <IconHuecos className={ICON_CLASS} />,
    },
    {
      href: '/admin/servicios',
      label: text('Servicios', 'Services'),
      icon: <IconServicios className={ICON_CLASS} />,
    },
    {
      href: '/admin/adicionales',
      label: text('Adicionales', 'Add-ons'),
      icon: <IconServicios className={ICON_CLASS} />,
    },
    {
      href: '/admin/profesionales',
      label: text('Profesionales', 'Professionals'),
      icon: <IconProfesionales className={ICON_CLASS} />,
    },
    {
      href: '/admin/horarios',
      label: text('Horarios', 'Hours'),
      icon: <IconHorarios className={ICON_CLASS} />,
    },
    {
      href: '/admin/contenido',
      label: text('Contenido', 'Content'),
      icon: <IconContenido className={ICON_CLASS} />,
    },
    {
      href: '/admin/publicacion',
      label: text('Publicación', 'Publishing'),
      icon: <IconPublicacion className={ICON_CLASS} />,
    },
    {
      href: '/admin/cuenta',
      label: text('Cuenta', 'Account'),
      icon: <IconCuenta className={ICON_CLASS} />,
    },
  ];
}

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const locale = await getLocalePreference();
  const { text: t } = getAdminMessages(locale);
  // The proxy rejects anonymous traffic early, while this database-backed
  // check also invalidates a still-signed JWT when its user was deleted,
  // disabled or demoted after login.
  let user;
  try {
    user = await requireAdmin();
  } catch (error) {
    // The edge proxy can only inspect the JWT role. A user deleted, demoted
    // or logged out everywhere after that token was minted reaches this
    // database-backed guard; send them back to sign-in instead of exposing a
    // generic error page. Real database failures still propagate to the
    // panel error boundary.
    if (error instanceof UnauthorizedAdminError) redirect('/admin/login');
    throw error;
  }
  const unattended = await countUnattendedStaffNotifications();

  // On Dashboard, because that's where the list lives. Rendered in the nav
  // rather than only on the dashboard itself so a booking nobody was told
  // about is visible from whatever page the operator happens to be on.
  const navItems = navItemsFor(t).map((item) =>
    item.href === '/admin' && unattended > 0 ? { ...item, badge: unattended } : item,
  );

  return (
    <LocaleProvider locale={locale}>
      <ToastProvider>
        <div className="flex min-h-screen flex-col bg-bg-secondary md:flex-row">
          <AdminMobileNav navItems={navItems} userEmail={user.email} signOutAction={adminSignOut} />

          <aside className="sticky top-0 hidden h-screen w-68 shrink-0 flex-col overflow-hidden border-r border-white/10 bg-[#302d29] text-bg-primary md:flex">
            <div className="relative border-b border-white/10 px-6 py-7">
              <div
                aria-hidden
                className="absolute -right-8 -top-10 h-28 w-28 rounded-full border border-champagne/20"
              />
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-champagne/45 font-display text-sm text-champagne">
                  S
                </span>
                <div>
                  <p className="font-display text-lg font-medium text-bg-primary">
                    {siteContent.brand.name}
                  </p>
                  <p className="mt-1 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-bg-primary/55">
                    {t('Panel administrativo', 'Admin panel')}
                  </p>
                </div>
              </div>
            </div>

            <SidebarNav navItems={navItems} />

            <div className="border-t border-white/10 p-5">
              <p className="font-mono text-[0.6rem] uppercase tracking-[0.16em] text-bg-primary/45">
                {t('Sesión activa', 'Active session')}
              </p>
              <p className="mt-1.5 truncate text-xs text-bg-primary/70">{user.email}</p>
              <form action={adminSignOut}>
                <button
                  type="submit"
                  className="mt-3 font-body text-sm text-bg-primary/65 transition-colors hover:text-bg-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne"
                >
                  {t('Cerrar sesión', 'Sign out')}
                </button>
              </form>
              <LanguageSwitcher locale={locale} dark className="mt-4 w-full justify-center" />
            </div>
          </aside>

          <main className="min-w-0 flex-1 overflow-hidden bg-[radial-gradient(circle_at_100%_0%,rgba(109,51,70,0.08),transparent_32%),linear-gradient(135deg,rgba(255,255,255,0.16),transparent_42%)] px-4 py-6 sm:px-6 md:p-8 lg:p-10">
            <div className="mx-auto w-full max-w-[1500px]">{children}</div>
          </main>
        </div>
      </ToastProvider>
    </LocaleProvider>
  );
}
