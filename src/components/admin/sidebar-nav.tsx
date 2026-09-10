'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

/**
 * `badge` is the count of bookings the salon has not been told about. It
 * rides on the nav rather than living only on the dashboard so it is
 * visible from every admin page — the failure being guarded against is
 * "nobody noticed", and a signal you have to navigate to in order to see
 * does not guard against that.
 */
export type NavItem = { href: string; label: string; icon: ReactNode; badge?: number };

function isActive(pathname: string, href: string) {
  return href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
}

export function SidebarNav({ navItems }: { navItems: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-5">
      {navItems.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'group relative flex items-center gap-3 rounded-sm px-3 py-3 font-body text-sm transition-[background-color,color,transform] duration-200',
              active
                ? 'translate-x-0.5 bg-white/10 text-bg-primary'
                : 'text-bg-primary/62 hover:translate-x-0.5 hover:bg-white/[0.055] hover:text-bg-primary',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'absolute inset-y-2 left-0 w-[2px] bg-champagne transition-transform duration-200 ease-[var(--ease-fluid)]',
                active ? 'scale-y-100' : 'scale-y-0',
              )}
            />
            <span
              className={cn(
                'shrink-0 transition-colors duration-200',
                active ? 'text-champagne' : 'text-bg-primary/45 group-hover:text-bg-primary/80',
              )}
            >
              {item.icon}
            </span>
            {item.label}
            {item.badge ? <NavBadge count={item.badge} /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavBadge({ count }: { count: number }) {
  const { text: t } = getAdminMessages(useLocale());

  return (
    <span className="ml-auto inline-flex min-w-[1.375rem] items-center justify-center rounded-full bg-wine px-1.5 py-0.5 font-mono text-[0.625rem] font-medium tabular-nums leading-none text-white">
      {/* `aria-label` used to sit on this span. ARIA forbids naming a
          `generic` role, so the count never reached the link's accessible
          name — Chromium computed it as plain "Dashboard" and the whole
          point of the badge was lost to anyone using a screen reader. The
          digits are hidden from AT and the real text is supplied beside
          them, which composes into the link's name properly. */}
      <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
      <span className="sr-only">
        {count === 1
          ? t('1 reserva sin ver', '1 unseen booking')
          : t(`${count} reservas sin ver`, `${count} unseen bookings`)}
      </span>
    </span>
  );
}
