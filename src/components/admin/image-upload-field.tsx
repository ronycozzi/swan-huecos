'use client';

import { useEffect, useState, useTransition, type ChangeEvent } from 'react';

import { Button, buttonClasses } from '@/components/ui/button';
import { uploadImage } from '@/lib/actions/upload-image';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

type ImageUploadFieldProps = {
  folder: 'servicios' | 'profesionales';
  name: string;
  initialValue: string | null;
  /** Lets the parent form disable its own submit button while an upload is
   * in flight — without this, clicking "Guardar" while "Subiendo…" is still
   * showing submits with the hidden input's stale value (empty on create,
   * previous image on edit), and the now-late `setValue()` call updates a
   * form that has already navigated away, orphaning the uploaded file. */
  onUploadingChange?: (uploading: boolean) => void;
};

export function ImageUploadField({
  folder,
  name,
  initialValue,
  onUploadingChange,
}: ImageUploadFieldProps) {
  const [value, setValue] = useState(initialValue ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);

  useEffect(() => {
    onUploadingChange?.(isPending);
  }, [isPending, onUploadingChange]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    startTransition(async () => {
      setError(null);
      try {
        const formData = new FormData();
        formData.set('file', file);
        const result = await uploadImage(folder, formData);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setValue(result.path);
      } catch {
        // Network/session failures reject before the action can return its
        // normal result. Keep the form mounted and make retry possible.
        setError(
          t(
            'No pudimos subir la imagen. Revisá tu conexión o sesión y probá de nuevo.',
            'We could not upload the image. Check your connection or session and try again.',
          ),
        );
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
        {t('Imagen', 'Image')}
      </p>
      <input type="hidden" name={name} value={value} />
      <div className="flex items-center gap-4">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt=""
            className="h-20 w-20 shrink-0 border border-border object-cover"
          />
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center border border-dashed border-border-strong text-center text-[0.625rem] leading-tight text-text-secondary">
            {t('Sin imagen', 'No image')}
          </div>
        )}
        <div className="flex flex-col items-start gap-2">
          <label
            className={buttonClasses({
              size: 'sm',
              // `sr-only` (not `hidden`) keeps the input focusable via Tab —
              // a `display:none` input drops out of the tab order entirely,
              // making the control unreachable by keyboard (no way to
              // trigger the file picker without a mouse). `focus-within`
              // puts the same ring the rest of the app uses around the
              // visible label whenever the hidden input itself has focus.
              className:
                'cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-champagne-dark',
            })}
          >
            {isPending
              ? t('Subiendo…', 'Uploading…')
              : value
                ? t('Cambiar imagen', 'Change image')
                : t('Subir imagen', 'Upload image')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={isPending}
              onChange={handleFileChange}
            />
          </label>
          {value ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              tone="danger"
              onClick={() => setValue('')}
            >
              {t('Quitar imagen', 'Remove image')}
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p className="text-xs text-danger">{localizeAdminActionError(error, locale)}</p>
      ) : null}
    </div>
  );
}
