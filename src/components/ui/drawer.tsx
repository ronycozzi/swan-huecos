'use client';

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { EASE_FLUID } from '@/lib/motion/variants';

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  side?: 'left' | 'right';
};

/** Slide-in panel — mobile admin navigation today, detail views later. */
export function Drawer({ open, onClose, title, children, side = 'left' }: DrawerProps) {
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const from = side === 'left' ? '-100%' : '100%';

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50">
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 bg-[rgba(37,37,35,0.45)]"
            initial={prefersReducedMotion ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className={`absolute top-0 ${side === 'left' ? 'left-0' : 'right-0'} flex h-full w-full max-w-xs flex-col border-border bg-surface-solid shadow-[var(--shadow-elevated)] ${side === 'left' ? 'border-r' : 'border-l'}`}
            initial={prefersReducedMotion ? undefined : { x: from }}
            animate={{ x: '0%' }}
            exit={prefersReducedMotion ? undefined : { x: from }}
            transition={{ duration: 0.3, ease: EASE_FLUID }}
          >
            {title ? (
              <div className="flex items-center justify-between border-b border-border p-5">
                <h2 className="font-display text-lg font-medium text-text-primary">{title}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar"
                  className="text-text-secondary transition-colors hover:text-text-primary"
                >
                  ✕
                </button>
              </div>
            ) : null}
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
