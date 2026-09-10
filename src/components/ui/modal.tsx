'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { EASE_FLUID } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const subscribeToMount = () => () => {};
const getClientMountSnapshot = () => true;
const getServerMountSnapshot = () => false;

export function Modal({ open, onClose, title, children, footer }: ModalProps) {
  const mounted = useSyncExternalStore(
    subscribeToMount,
    getClientMountSnapshot,
    getServerMountSnapshot,
  );
  const prefersReducedMotion = usePrefersReducedMotion();
  // Modal is always mounted (see the note below) and often instantiated
  // once per row in a list (ConfirmDialog/AppointmentRescheduleTrigger) —
  // a hardcoded "modal-title" id meant every simultaneously-mounted
  // instance shared it, so `aria-labelledby="modal-title"` always resolved
  // to whichever modal's title happened to be first in the DOM instead of
  // the one actually open (same collision class as the reschedule form-id
  // bug, here degrading the announced dialog name for screen readers
  // rather than breaking a submit).
  const titleId = useId();
  // Ajuste de estado durante el render, del propio componente: es el patrón
  // que React documenta para derivar de props sin un efecto de más.
  const [everOpened, setEverOpened] = useState(open);
  if (open && !everOpened) setEverOpened(true);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  // Read via ref, not a dependency — callers routinely pass an inline
  // `onClose` (new identity every render). Depending on it directly would
  // re-run this effect (and fire the focus-restore cleanup below) on every
  // unrelated re-render while the modal is still open, yanking focus back
  // to the dialog mid-interaction (e.g. while a form inside it submits).
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [open]);

  // Portals have no server-side DOM equivalent. Keeping the server snapshot
  // and the first hydration snapshot both false prevents React from seeing
  // a portal on the client where the server rendered nothing.
  if (!mounted) return null;

  /**
   * El portal nace en la PRIMERA apertura, no al montar.
   *
   * `Modal` queda montado a propósito (ver la nota de abajo), pero las
   * pantallas de lista del panel instancian uno por FILA: dos ConfirmDialog
   * más el de reprogramar por turno activo, y encima la página emite las dos
   * maquetas — la de tarjetas para el celular y la tabla de escritorio. Con
   * cien filas eso son seiscientos `createPortal` con un `motion.div`
   * `fixed inset-0` en `document.body`, creados todos al hidratar, para
   * mostrar exactamente nada. La dueña abre esto desde el teléfono entre
   * clienta y clienta.
   *
   * Diferirlo no toca el invariante que defiende el comentario de abajo: lo
   * que ese comentario prohíbe es que la SALIDA dependa de que termine una
   * animación, y la salida sigue igual — una vez abierto, el modal queda
   * montado para siempre.
   */
  if (!everOpened) return null;

  // Always mounted, no AnimatePresence-gated unmount — see the identical
  // note in drawer.tsx. Visibility/interactivity derive directly from
  // `open` (`pointer-events-none` + `inert`), not from an exit animation
  // finishing, so an interrupted transition can never leave an invisible
  // backdrop blocking clicks on the page underneath.
  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center p-4',
        open ? '' : 'pointer-events-none',
      )}
    >
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-[rgba(37,37,35,0.45)]"
        // Ahora el portal nace en la primera apertura, así que el estado
        // cerrado ES el punto de partida correcto: antes `initial={false}`
        // evitaba que un modal recién montado hiciera un fade de salida
        // fantasma.
        initial={{ opacity: 0 }}
        animate={{ opacity: open ? 1 : 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
        onClick={onClose}
      />
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal={open || undefined}
        aria-labelledby={titleId}
        inert={!open}
        tabIndex={-1}
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={open ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: EASE_FLUID }}
        className="relative z-10 flex max-h-[calc(100vh-2rem)] w-full max-w-md flex-col border border-border-strong bg-surface-solid shadow-[var(--shadow-elevated)]"
      >
        <div className="shrink-0 border-b border-border p-5">
          <h2 id={titleId} className="font-display text-lg font-medium text-text-primary">
            {title}
          </h2>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer ? (
          <div className="flex shrink-0 justify-end gap-3 border-t border-border p-5">{footer}</div>
        ) : null}
      </motion.div>
    </div>,
    document.body,
  );
}
