'use client';

import Link from 'next/link';
import { useTransition } from 'react';

import { useToast } from '@/components/ui/toast';
import { toggleServiceActive, toggleServiceFeatured } from '@/lib/actions/admin-services';

type ServiceRowActionsProps = {
  serviceId: string;
  active: boolean;
  featured: boolean;
};

export function ServiceRowActions({ serviceId, active, featured }: ServiceRowActionsProps) {
  const [isPending, startTransition] = useTransition();
  const showToast = useToast();

  function toggleActive() {
    startTransition(async () => {
      await toggleServiceActive(serviceId, !active);
      showToast({
        tone: 'success',
        message: !active ? 'Servicio activado.' : 'Servicio desactivado.',
      });
    });
  }

  function toggleFeatured() {
    startTransition(async () => {
      await toggleServiceFeatured(serviceId, !featured);
      showToast({
        tone: 'success',
        message: !featured ? 'Servicio destacado.' : 'Servicio ya no está destacado.',
      });
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/admin/servicios/${serviceId}`}
        className="border border-border-strong px-2.5 py-1 text-xs text-text-primary transition-colors hover:border-champagne-dark"
      >
        Editar
      </Link>
      <button
        type="button"
        disabled={isPending}
        onClick={toggleFeatured}
        className="border border-champagne-dark/40 px-2.5 py-1 text-xs text-champagne-dark transition-colors hover:bg-champagne-soft disabled:pointer-events-none disabled:opacity-50"
      >
        {featured ? 'Quitar destacado' : 'Destacar'}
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
