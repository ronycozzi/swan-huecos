'use client';

import { useEffect, useState } from 'react';

/** Tracks which of the given section ids is currently most visible. */
export function useActiveSection(ids: string[]): string | null {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    // IntersectionObserver only delivers entries for targets whose state
    // changed since the last callback, not the full current state of every
    // observed element — picking the best of just `entries` (as this used
    // to) meant that if a section's own exit and the next section's own
    // enter landed in different callback batches (routine during a fast
    // scroll/flick, and close to guaranteed for a section many viewport
    // heights tall like Reservas, which rarely crosses the mid-range
    // thresholds at all), the indicator could get stuck on whichever
    // section last had `entries` say something about it. Keeping a
    // persistent ratio per id and always recomputing the best across all of
    // them fixes that regardless of how the batches land.
    // Absolute intersected height, NOT `intersectionRatio`. The ratio is
    // normalized by each target's OWN height, so a short section scores far
    // higher than a tall one occupying the very same detection band —
    // Reservas is several viewport-heights tall and never got above ~0.05,
    // so it lost to whatever shorter section was still clipping the band.
    // Measuring how much of the band each section actually fills is
    // size-independent and makes every seam switch at the same place.
    const areas = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          areas.set(entry.target.id, entry.isIntersecting ? entry.intersectionRect.height : 0);
        }

        let bestId: string | null = null;
        let bestArea = 0;
        for (const [id, area] of areas) {
          if (area > bestArea) {
            bestArea = area;
            bestId = id;
          }
        }
        // Assigned unconditionally, including null. Guarding on `bestId`
        // meant the highlight could never be cleared: scrolling back up to
        // the Hero, or into Profesionales (neither is a nav target, so
        // neither is observed), left every tracked ratio at 0 and the header
        // kept underlining whichever section the user had left.
        setActiveId(bestId);
      },
      { rootMargin: '-35% 0px -55% 0px', threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [ids]);

  return activeId;
}
