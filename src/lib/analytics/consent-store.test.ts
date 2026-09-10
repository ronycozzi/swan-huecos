import { describe, expect, it } from 'vitest';

import { createAnalyticsConsentStore, shouldRestartAnalyticsDocument } from './consent-store';

describe('analytics consent store', () => {
  it('uses persisted consent when storage is available', () => {
    const store = createAnalyticsConsentStore();
    expect(store.read(() => 'granted')).toBe('granted');
  });

  it('keeps the current-tab choice when storage access is blocked', () => {
    const store = createAnalyticsConsentStore();
    const blocked = () => {
      throw new Error('storage blocked');
    };

    store.write('granted', blocked);
    expect(store.read(blocked)).toBe('granted');
    store.write('denied', blocked);
    expect(store.read(blocked)).toBe('denied');
  });

  it('restarts only when a loaded analytics session is revoked', () => {
    expect(shouldRestartAnalyticsDocument('granted', 'denied')).toBe(true);
    expect(shouldRestartAnalyticsDocument('unset', 'denied')).toBe(false);
    expect(shouldRestartAnalyticsDocument('denied', 'denied')).toBe(false);
    expect(shouldRestartAnalyticsDocument('granted', 'granted')).toBe(false);
  });
});
