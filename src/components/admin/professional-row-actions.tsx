'use client';

import Link from 'next/link';
import { useTransition } from 'react';

import { useToast } from '@/components/ui/toast';
import {
  toggleProfessionalActive,
  toggleProfessionalVisible,
} from '@/lib/actions/admin-professionals';

type ProfessionalRowActionsProps = {
  professionalId: string;
  active: boolean;
  visibleOnLanding: boolean;
};

export function ProfessionalRowActions({
  professionalId,
  active,
  visibleOnLanding,
}: ProfessionalRowActionsProps) {
  const [isPending, startTransition] = useTransition();
  const showToast = useToast();

  function toggleActive() {
    startTransition(async () => {
      await toggleProfessionalActive(professionalId, !active);
      showToast({ tone: 'success', message: !active ? 'Profesional activada.' : 'Profesional desactivada.' });
    });
  }

  function toggleVisible() {
    startTransition(async () => {
      await toggleProfessionalVisible(professionalId, !visibleOnLanding);
      showToast({
        tone: 'success',
        message: !visibleOnLanding ? 'Ahora aparece en la landing.' : 'Ya no aparece en la landing.',
      });
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/admin/profesionales/${professionalId}`}
        className="border border-border-strong px-2.5 py-1 text-xs text-text-primary transition-colors hover:border-champagne-dark"
      >
        Editar
      </Link>
      <button
        type="button"
        disabled={isPending}
        onClick={toggleVisible}
        className="border border-champagne-dark/40 px-2.5 py-1 text-xs text-champagne-dark transition-colors hover:bg-champagne-soft disabled:pointer-events-none disabled:opacity-50"
      >
        {visibleOnLanding ? 'Ocultar en landing' : 'Mostrar en landing'}
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={toggleActive}
        className="border border-danger/40 px-2.5 py-1 text-xs text-danger transition-colors hover:bg-danger-surface disabled:pointer-events-none disabled:opacity-50"
      >
        {active ? 'Desactivar' : 'Activar'}
      </button>
    </div>
  );
}
