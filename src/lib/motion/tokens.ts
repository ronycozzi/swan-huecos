/**
 * JS-side motion tokens — Motion needs numbers/objects, not CSS `var()`
 * strings, so these mirror (not replace) the custom properties in
 * globals.css. Same duplication pattern already accepted there for
 * `EASE_FLUID`/`--ease-fluid` in variants.ts.
 */

export const EASE_SNAP = [0.34, 1.56, 0.64, 1] as const;

export const DURATION = {
  micro: 0.15,
  rapid: 0.26,
  base: 0.42,
  editorial: 0.9,
  ambient: 14,
} as const;

export const SPRING = {
  /** Icon flips, hover feedback — quick settle with a touch of overshoot. */
  snappy: { stiffness: 320, damping: 30, mass: 0.6 },
  /** Matches the header's existing scroll-progress spring. */
  smooth: { stiffness: 120, damping: 24, mass: 0.2 },
  /** Motion `layout` transitions (card expand/collapse). */
  layout: { stiffness: 220, damping: 28, mass: 0.5 },
} as const;

export const STAGGER = {
  tight: 0.05,
  normal: 0.1,
  loose: 0.16,
} as const;

export const SCROLL_RANGE = {
  full: [0, 1],
  earlyOut: [0, 0.85],
  lateIn: [0.15, 1],
} as const;

export const DISTANCE = {
  xs: 12,
  sm: 24,
  md: 36,
  lg: 64,
} as const;

export const SCALE = {
  breatheMin: 1,
  breatheMax: 1.015,
  pressed: 0.98,
} as const;

/** Ceiling for any transition blur — never go softer than this. */
export const BLUR_MAX = 6;
