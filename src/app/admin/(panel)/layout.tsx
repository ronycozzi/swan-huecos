import type { ReactNode } from 'react';
import Link from 'next/link';

import { auth } from '@/auth';
import { adminSignOut } from '@/app/admin/(panel)/actions';
import { AdminMobileNav } from '@/components/admin/admin-mobile-nav';
import { ToastProvider } from '@/components/ui/toast';

const NAV_ITEMS = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/reservas', label: 'Reservas' },
  { href: '/admin/calendario', label: 'Calendario' },
  { href: '/admin/servicios', label: 'Servicios' },
  { href: '/admin/profesionales', label: 'Profesionales' },
  { href: '/admin/horarios', label: 'Horarios' },
  { href: '/admin/contenido', label: 'Contenido' },
];

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const session = await auth();

  return (
    <ToastProvider>
      <div className="flex min-h-screen flex-col bg-bg-secondary md:flex-row">
        <AdminMobileNav
          navItems={NAV_ITEMS}
          userEmail={session?.user?.email}
          signOutAction={adminSignOut}
        />

        <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface-solid md:flex">
          <div className="border-b border-border p-6">
            <p className="font-display text-lg font-medium text-text-primary">Swan Estética</p>
            <p className="text-xs text-text-secondary">Panel administrativo</p>
          </div>

          <nav className="flex flex-1 flex-col gap-1 p-4">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-3 py-2 font-body text-sm text-text-primary transition-colors hover:bg-champagne-soft"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="border-t border-border p-4">
            <p className="truncate text-xs text-text-secondary">{session?.user?.email}</p>
            <form action={adminSignOut}>
              <button
                type="submit"
                className="mt-2 font-body text-sm text-text-secondary transition-colors hover:text-text-primary"
              >
                Cerrar sesión
              </button>
            </form>
          </div>
        </aside>

        <main className="flex-1 p-6 md:p-8">{children}</main>
      </div>
    </ToastProvider>
  );
}
