'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';

import { cn } from '@/lib/cn';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { StatusIcon, toneClasses, type SemanticTone } from '@/components/ui/status-indicator';

type ToastEntry = { id: string; tone: SemanticTone; message: string };
type ShowToast = (toast: { tone: SemanticTone; message: string }) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>');
  return ctx;
}

const AUTO_DISMISS_MS = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const prefersReducedMotion = usePrefersReducedMotion();

  const show = useCallback<ShowToast>((toast) => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { ...toast, id }]);
    setTimeout(() => {
      setToasts((current) => current.filter((entry) => entry.id !== id));
    }, AUTO_DISMISS_MS);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* The live-region attributes belong on this PERSISTENT wrapper, not
          on the toast nodes themselves. A polite live region that is
          inserted into the DOM together with its content is the classic
          case assistive tech misses — the region has to already exist for
          the insertion to be announced. */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              role="status"
              initial={prefersReducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={cn(
                'pointer-events-auto flex items-center gap-2.5 border px-4 py-3 text-sm shadow-[var(--shadow-elevated)]',
                toneClasses[toast.tone],
              )}
            >
              <StatusIcon tone={toast.tone} />
              {toast.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
