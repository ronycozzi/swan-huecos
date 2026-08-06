'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { loginAction } from '@/app/admin/login/actions';

export default function AdminLoginPage() {
  const [error, formAction, isPending] = useActionState(loginAction, undefined);

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-secondary px-4">
      <div className="w-full max-w-sm border border-border bg-surface-solid p-8">
        <p className="font-display text-2xl font-medium text-text-primary">Swan Estética</p>
        <p className="mt-1 text-sm text-text-secondary">Panel administrativo</p>

        <form action={formAction} className="mt-8 flex flex-col gap-4">
          <Input
            label="Email"
            name="email"
            type="email"
            required
            autoComplete="username"
          />

          <Input
            label="Contraseña"
            name="password"
            type="password"
            required
            autoComplete="current-password"
          />

          {error ? (
            <p className="border border-danger/30 bg-danger-surface px-3.5 py-2.5 text-sm text-danger">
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
