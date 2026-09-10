'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { loginAction } from '@/app/admin/login/actions';
import { siteContent } from '@/lib/data/site-content';
import { LanguageSwitcher } from '@/components/i18n/language-switcher';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type AdminLoginFormProps = {
  callbackUrl: string;
};

export function AdminLoginForm({ callbackUrl }: AdminLoginFormProps) {
  const [error, formAction, isPending] = useActionState(loginAction, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg-secondary px-4 py-10 sm:px-6">
      <div
        aria-hidden
        className="absolute -right-32 -top-40 h-[34rem] w-[34rem] rounded-full border border-wine/10"
      />
      <div
        aria-hidden
        className="absolute -bottom-48 -left-24 h-[30rem] w-[30rem] rounded-full border border-champagne-dark/15"
      />
      <main className="relative grid w-full max-w-4xl overflow-hidden rounded-md border border-border bg-surface-solid shadow-[var(--shadow-elevated)] lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative overflow-hidden bg-[#302d29] px-8 py-10 text-bg-primary sm:px-10 lg:flex lg:min-h-[35rem] lg:flex-col lg:justify-between lg:px-12 lg:py-12">
          <div
            aria-hidden
            className="absolute -right-20 top-16 h-72 w-72 rounded-full border border-champagne/20"
          />
          <div
            aria-hidden
            className="absolute -right-2 top-36 h-44 w-44 rounded-full border border-wine/35"
          />
          <div className="relative">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-champagne/50 font-display text-lg text-champagne">
              S
            </span>
            <p className="mt-8 font-mono text-[0.625rem] uppercase tracking-[0.22em] text-bg-primary/85">
              {t('Gestión', 'Management')} {siteContent.brand.name}
            </p>
            <h1 className="mt-3 max-w-[10ch] font-display text-4xl font-medium leading-[1.02] tracking-[-0.02em] sm:text-5xl">
              {t('Todo tu espacio, en orden.', 'Your whole business, in order.')}
            </h1>
          </div>
          <p className="relative mt-10 max-w-[34ch] text-sm leading-relaxed text-bg-primary/65 lg:mt-0">
            {t(
              'Administrá turnos, profesionales, servicios y el contenido de la landing desde un solo lugar.',
              'Manage bookings, professionals, services, and your landing page content from one place.',
            )}
          </p>
        </section>

        <section className="px-7 py-9 sm:px-10 sm:py-12 lg:flex lg:flex-col lg:justify-center">
          <div className="mb-8 flex justify-end lg:-mt-8">
            <LanguageSwitcher locale={locale} />
          </div>
          <p className="font-mono text-[0.625rem] font-semibold uppercase tracking-[0.18em] text-wine">
            {t('Acceso privado', 'Private access')}
          </p>
          <h2 className="mt-2 font-display text-3xl font-medium text-text-primary">
            {t('Bienvenida', 'Welcome')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-text-secondary">
            {t(
              'Ingresá con tu cuenta administradora para continuar.',
              'Sign in with your admin account to continue.',
            )}
          </p>

          {/* React 19 resets a `<form action>` regardless of outcome. Keep the
              email after a rejected login, but clear the password manually so
              retries do not spend extra rate-limit attempts on retyping. */}
          <form
            action={formAction}
            onReset={(event) => {
              event.preventDefault();
              const password = event.currentTarget.elements.namedItem('password');
              if (password instanceof HTMLInputElement) password.value = '';
            }}
            className="mt-8 flex flex-col gap-4"
          >
            {callbackUrl ? <input type="hidden" name="callbackUrl" value={callbackUrl} /> : null}
            <Input
              label="Email"
              name="email"
              type="email"
              maxLength={254}
              required
              autoComplete="username"
            />

            <Input
              label={t('Contraseña', 'Password')}
              name="password"
              type="password"
              maxLength={72}
              required
              autoComplete="current-password"
            />

            {error ? (
              <p
                role="alert"
                className="border border-danger/30 bg-danger-surface px-3.5 py-2.5 text-sm text-danger"
              >
                {error}
              </p>
            ) : null}

            <Button variant="primary" className="mt-2 w-full justify-center" disabled={isPending}>
              {isPending ? t('Ingresando…', 'Signing in…') : t('Ingresar', 'Sign in')}
            </Button>
          </form>
        </section>
      </main>
    </div>
  );
}
