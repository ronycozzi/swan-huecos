'use client';

import { useState } from 'react';
import Link from 'next/link';

import { Drawer } from '@/components/ui/drawer';

type NavItem = { href: string; label: string };

type AdminMobileNavProps = {
  navItems: NavItem[];
  userEmail?: string | null;
  signOutAction: () => Promise<void>;
};

export function AdminMobileNav({ navItems, userEmail, signOutAction }: AdminMobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center justify-between border-b border-border bg-surface-solid p-4 md:hidden">
      <p className="font-display text-lg font-medium text-text-primary">Swan Estética</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir menú"
        className="flex h-9 w-9 flex-col items-center justify-center gap-1.5"
      >
        <span aria-hidden="true" className="h-px w-6 bg-text-primary" />
        <span aria-hidden="true" className="h-px w-6 bg-text-primary" />
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} title="Swan Estética">
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="px-3 py-2.5 font-body text-sm text-text-primary transition-colors hover:bg-champagne-soft"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 border-t border-border pt-4">
          <p className="truncate text-xs text-text-secondary">{userEmail}</p>
          <form action={signOutAction}>
            <button
              type="submit"
              className="mt-2 font-body text-sm text-text-secondary transition-colors hover:text-text-primary"
            >
              Cerrar sesión
            </button>
          </form>
        </div>
      </Drawer>
    </div>
  );
}
