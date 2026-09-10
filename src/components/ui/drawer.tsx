'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';

import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { EASE_FLUID } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';
import { useLocale } from '@/components/i18n/locale-provider';

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  side?: 'left' | 'right';
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const subscribeToMount = () => () => {};
const getClientMountSnapshot = () => true;
const getServerMountSnapshot = () => false;

/** Slide-in panel — mobile admin navigation today, detail views later. */
export function Drawer({ open, onClose, title, children, side = 'left' }: DrawerProps) {
  const locale = useLocale();
  const mounted = useSyncExternalStore(
    subscribeToMount,
    getClientMountSnapshot,
    getServerMountSnapshot,
  );
  const prefersReducedMotion = usePrefersReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  // Was a hardcoded "drawer-title". Only one Drawer is mounted today so
  // there's no live collision, but that's exactly the bug Modal already
  // had to fix — duplicate ids resolve to the first match in document
  // order, silently mislabeling every dialog after the first.
  const titleId = useId();
  // Read via ref, not a dependency — see the identical note in modal.tsx.
  // Callers like AdminMobileNav pass an inline `onClose`, which would
  // otherwise re-run this effect (and yank focus back into the drawer) on
  // every unrelated re-render while it's still open.
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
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

  if (!mounted) return null;

  const from = side === 'left' ? '-100%' : '100%';

  // Deliberately always mounted (no AnimatePresence-gated unmount): closing
  // this via a nav Link click races with Next.js's own route transition,
  // and that race could leave the exit animation stuck mid-flight — which
  // left an invisible-but-still-`pointer-events: auto` backdrop covering
  // the whole viewport, silently swallowing every tap on the page
  // underneath. Visibility/interactivity now derive directly from `open`
  // (`pointer-events-none` + `inert`), not from an animation finishing.
  return createPortal(
    <div className={cn('fixed inset-0 z-50', open ? '' : 'pointer-events-none')}>
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-[rgba(37,37,35,0.45)]"
        initial={false}
        animate={{ opacity: open ? 1 : 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
        onClick={onClose}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal={open || undefined}
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : locale === 'en' ? 'Panel' : 'Panel'}
        inert={!open}
        tabIndex={-1}
        className={`absolute top-0 ${side === 'left' ? 'left-0' : 'right-0'} flex h-full w-full max-w-xs flex-col border-border bg-surface-solid shadow-[var(--shadow-elevated)] ${side === 'left' ? 'border-r' : 'border-l'}`}
        initial={false}
        animate={{ x: open ? '0%' : from }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.3, ease: EASE_FLUID }}
      >
        <div className="flex items-center justify-between border-b border-border p-5">
          {title ? (
            <h2 id={titleId} className="font-display text-lg font-medium text-text-primary">
              {title}
            </h2>
          ) : (
            // Empty spacer — keeps the close button right-aligned via
            // `justify-between` when there's no title to balance it.
            <span aria-hidden="true" />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'en' ? 'Close' : 'Cerrar'}
            className="text-text-secondary transition-colors hover:text-text-primary"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </motion.div>
    </div>,
    document.body,
  );
}
