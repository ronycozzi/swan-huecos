export type AnalyticsConsentChoice = 'granted' | 'denied';
export type AnalyticsConsentSnapshot = AnalyticsConsentChoice | 'unset';

/**
 * `next/script` does not remove a third-party script after its component
 * unmounts. A document restart is therefore required when a visitor revokes
 * consent after GA has loaded; the next document starts with no GA loader.
 */
export function shouldRestartAnalyticsDocument(
  previous: AnalyticsConsentSnapshot,
  next: AnalyticsConsentChoice,
): boolean {
  return previous === 'granted' && next === 'denied';
}

/**
 * Keeps consent usable for the lifetime of the tab when browser privacy
 * settings block localStorage. Persistence is best-effort; the in-memory
 * value is the immediate source of truth for the current page.
 */
export function createAnalyticsConsentStore() {
  let volatileChoice: AnalyticsConsentChoice | null = null;

  return {
    read(readPersisted: () => string | null): AnalyticsConsentSnapshot {
      try {
        const stored = readPersisted();
        if (stored === 'granted' || stored === 'denied') return stored;
      } catch {
        // Fall through to the tab-local choice.
      }
      return volatileChoice ?? 'unset';
    },
    write(choice: AnalyticsConsentChoice, persist: () => void): void {
      volatileChoice = choice;
      try {
        persist();
      } catch {
        // The current page still observes volatileChoice.
      }
    },
  };
}
