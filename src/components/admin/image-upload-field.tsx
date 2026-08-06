'use client';

import { useState, useTransition, type ChangeEvent } from 'react';

import { uploadImage } from '@/lib/actions/upload-image';

type ImageUploadFieldProps = {
  folder: 'servicios' | 'profesionales';
  name: string;
  initialValue: string | null;
};

export function ImageUploadField({ folder, name, initialValue }: ImageUploadFieldProps) {
  const [value, setValue] = useState(initialValue ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    startTransition(async () => {
      setError(null);
      const formData = new FormData();
      formData.set('file', file);
      const result = await uploadImage(folder, formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setValue(result.path);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
        Imagen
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
            Sin imagen
          </div>
        )}
        <div className="flex flex-col items-start gap-2">
          <label className="cursor-pointer border border-border-strong px-3 py-1.5 text-xs text-text-primary transition-colors hover:border-champagne-dark">
            {isPending ? 'Subiendo…' : value ? 'Cambiar imagen' : 'Subir imagen'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={isPending}
              onChange={handleFileChange}
            />
          </label>
          {value ? (
            <button
              type="button"
              onClick={() => setValue('')}
              className="text-xs text-danger hover:underline"
            >
              Quitar imagen
            </button>
          ) : null}
        </div>
      </div>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}
