'use client';

import { useSyncExternalStore } from 'react';

const query = '(prefers-reduced-motion: reduce)';

/**
 * Un solo MediaQueryList para toda la app.
 *
 * `subscribe` y `getSnapshot` llamaban cada uno a `window.matchMedia(query)`,
 * y React invoca `getSnapshot` en cada render y otra vez al commitear. Este
 * hook lo usa casi todo lo animado —Modal, Drawer, Reveal, el hero, la grilla
 * de horarios, los toasts— así que en una pantalla del panel con cien filas
 * eran cientos de MediaQueryList creados por pasada de render, cada uno con
 * su propio listener.
 *
 * Perezoso y no a nivel de módulo: este archivo lo importan componentes que
 * también se evalúan en el servidor, donde `window` no existe.
 */
let cached: MediaQueryList | null = null;

function mediaQuery(): MediaQueryList {
  cached ??= window.matchMedia(query);
  return cached;
}

function subscribe(callback: () => void) {
  const mql = mediaQuery();
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getSnapshot() {
  return mediaQuery().matches;
}

function getServerSnapshot() {
  return false;
}

/**
 * Tracks the `prefers-reduced-motion` media query so animated components
 * can switch to instant, non-essential-motion-free states.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
