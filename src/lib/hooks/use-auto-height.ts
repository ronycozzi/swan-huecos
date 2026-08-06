'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Measures real content height so an accordion panel can transition a plain
 * `height` value instead of relying on `height: auto` (which neither the
 * CSS transition spec nor motion's animate-to-auto handle reliably inside
 * a flex/grid ancestor). Switches to `'auto'` once open so later reflows
 * (resize, font load) aren't clipped, and re-measures before collapsing.
 */
export function useAutoHeight(isOpen: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | 'auto'>(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (isOpen) {
      setHeight(el.scrollHeight);
    } else {
      setHeight(el.scrollHeight);
      requestAnimationFrame(() => setHeight(0));
    }
  }, [isOpen]);

  const onTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (event.propertyName === 'height' && isOpen) {
      setHeight('auto');
    }
  };

  return { ref, height, onTransitionEnd };
}
