'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Drawer } from '@/components/ui/drawer';
import { NavBadge } from '@/components/admin/sidebar-nav';
import { cn } from '@/lib/cn';
import { siteContent } from '@/lib/data/site-content';
import { LanguageSwitcher } from '@/components/i18n/language-switcher';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type NavItem = { href: string; label: string; icon: ReactNode; badge?: number };

type AdminMobileNavProps = {
  navItems: NavItem[];
  userEmail?: string | null;
  signOutAction: () => Promise<void>;
};

function isActive(pathname: string, href: string) {
  return href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
}

export function AdminMobileNav({ navItems, userEmail, signOutAction }: AdminMobileNavProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  // A badge that only exists inside the drawer is a badge nobody sees on a
  // phone — the whole point is noticing without going looking.
  const pendingTotal = navItems.reduce((total, item) => total + (item.badge ?? 0), 0);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface-solid/92 px-4 py-3 backdrop-blur-md md:hidden">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-champagne-dark/35 font-display text-sm text-champagne-dark">
          S
        </span>
        <div>
          <p className="font-display text-base font-medium leading-none text-text-primary">
            {siteContent.brand.name}
          </p>
          <p className="mt-1 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-text-secondary">
            {t('Panel', 'Admin')}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={
          pendingTotal > 0
            ? t(`Abrir menú (${pendingTotal} sin ver)`, `Open menu (${pendingTotal} unseen)`)
            : t('Abrir menú', 'Open menu')
        }
        className="relative flex h-11 w-11 flex-col items-center justify-center gap-1.5 rounded-sm border border-border bg-bg-primary/65 transition-colors hover:bg-champagne-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
      >
        <span aria-hidden="true" className="h-px w-6 bg-text-primary" />
        <span aria-hidden="true" className="h-px w-6 bg-text-primary" />
        {pendingTotal > 0 ? (
          <span
            aria-hidden="true"
            className="absolute right-1 top-1.5 h-2 w-2 rounded-full bg-wine"
          />
        ) : null}
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} title={siteContent.brand.name}>
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 font-body text-sm transition-colors',
                  active
                    ? 'bg-champagne-soft text-champagne-dark'
                    : 'text-text-primary hover:bg-champagne-soft',
                )}
              >
                <span className={active ? 'text-champagne-dark' : 'text-text-secondary/70'}>
                  {item.icon}
                </span>
                {item.label}
                {item.badge ? <NavBadge count={item.badge} /> : null}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 border-t border-border pt-4">
          <p className="truncate text-xs text-text-secondary">{userEmail}</p>
          <form action={signOutAction}>
            <button
              type="submit"
              className="mt-2 font-body text-sm text-text-secondary transition-colors hover:text-text-primary"
            >
              {t('Cerrar sesión', 'Sign out')}
            </button>
          </form>
          <LanguageSwitcher locale={locale} className="mt-4 w-full justify-center" />
        </div>
      </Drawer>
    </header>
  );
}
