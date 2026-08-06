'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { loginAction } from '@/app/admin/login/actions';

export default function AdminLoginPage() {
  const [error, formAction, isPending] = useActionState(loginAction, undefined);

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-secondary px-4">
      <div className="w-full max-w-sm border border-border bg-surface-solid p-8">
        <p className="font-display text-2xl font-medium text-text-primary">Swan Estética</p>
        <p className="mt-1 text-sm text-text-secondary">Panel administrativo</p>

        <form action={formAction} className="mt-8 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-text-secondary">
              Email
            </span>
            <input
              name="email"
              type="email"
              required
              autoComplete="username"
              className="w-full border border-border bg-transparent px-3.5 py-2.5 font-body text-sm text-text-primary outline-none transition-colors duration-200 focus:border-champagne-dark"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-text-secondary">
              Contraseña
            </span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="w-full border border-border bg-transparent px-3.5 py-2.5 font-body text-sm text-text-primary outline-none transition-colors duration-200 focus:border-champagne-dark"
            />
          </label>

          {error ? (
            <p className="border border-state-busy/30 bg-state-busy-surface px-3.5 py-2.5 text-sm text-state-busy">
              {error}
            </p>
          ) : null}

          <Button variant="primary" className="mt-2 w-full justify-center" disabled={isPending}>
            {isPending ? 'Ingresando…' : 'Ingresar'}
          </Button>
        </form>
      </div>
    </div>
  );
}
