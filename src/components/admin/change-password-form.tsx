'use client';

import { useActionState, useEffect, useRef } from 'react';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { useSaveToast } from '@/lib/hooks/use-save-toast';
import { changeOwnPassword } from '@/lib/actions/admin-account';
import { MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH } from '@/lib/validation/password';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

export function ChangePasswordForm() {
  const [error, formAction, isPending] = useActionState(changeOwnPassword, undefined);
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  useSaveToast(isPending, error);
  const formRef = useRef<HTMLFormElement>(null);
  const wasPending = useRef(false);
  const allowReset = useRef(false);

  /**
   * The only admin form that should clear itself, and only on success.
   *
   * Three typed passwords left sitting on screen after a save is the one
   * case where lingering values are worse than useless. But they must NOT
   * be wiped on failure either — "la contraseña actual no es correcta"
   * would otherwise cost the operator all three fields to fix one typo.
   * React 19's automatic post-submit reset can't express that split: it
   * fires regardless of outcome (see lib/forms/keep-values-on-error.ts).
   * So `onReset` cancels every reset except the deliberate one below.
   */
  useEffect(() => {
    if (wasPending.current && !isPending && !error) {
      allowReset.current = true;
      formRef.current?.reset();
      allowReset.current = false;
    }
    wasPending.current = isPending;
  }, [isPending, error]);

  return (
    <form
      ref={formRef}
      action={formAction}
      onReset={(event) => {
        if (!allowReset.current) event.preventDefault();
      }}
      className="flex max-w-md flex-col gap-4"
    >
      {error ? (
        <ErrorState
          title={t('No pudimos cambiar la contraseña', 'We could not change the password')}
          description={localizeAdminActionError(error, locale)}
        />
      ) : null}

      <Input
        label={t('Contraseña actual', 'Current password')}
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        maxLength={MAX_PASSWORD_BYTES}
        required
      />
      <Input
        label={t('Contraseña nueva', 'New password')}
        name="newPassword"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={MAX_PASSWORD_BYTES}
        hint={t(
          `Mínimo ${MIN_PASSWORD_LENGTH} caracteres. Una frase larga y fácil de recordar es más segura que algo corto con símbolos.`,
          `At least ${MIN_PASSWORD_LENGTH} characters. A long, memorable passphrase is safer than a short string with symbols.`,
        )}
        required
      />
      <Input
        label={t('Repetir contraseña nueva', 'Repeat new password')}
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={MAX_PASSWORD_BYTES}
        required
      />

      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? t('Guardando…', 'Saving…') : t('Cambiar contraseña', 'Change password')}
        </Button>
      </div>
    </form>
  );
}
