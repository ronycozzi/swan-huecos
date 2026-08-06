'use client';

import { useState, useTransition } from 'react';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { deleteException } from '@/lib/actions/admin-schedule';

export function ExceptionRowDelete({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const showToast = useToast();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-danger hover:underline"
      >
        Eliminar
      </button>

      <ConfirmDialog
        open={open}
        title="¿Eliminar esta excepción?"
        description="La fecha vuelve a regirse por el horario habitual."
        confirmLabel="Sí, eliminar"
        tone="danger"
        loading={isPending}
        onConfirm={() => {
          startTransition(async () => {
            await deleteException(id);
            showToast({ tone: 'success', message: 'Excepción eliminada.' });
          });
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
