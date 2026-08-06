import { describe, it, expect, vi, afterEach } from 'vitest';
import { rateLimit } from './rate-limit';

describe('rateLimit', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows exactly `limit` calls within the window, then blocks', () => {
    const key = `test:${Math.random()}`;
    let allowed = 0;
    for (let i = 0; i < 10; i++) {
      if (rateLimit(key, 5, 60_000)) allowed++;
    }
    expect(allowed).toBe(5);
  });

  it('tracks distinct keys independently', () => {
    const a = `a:${Math.random()}`;
    const b = `b:${Math.random()}`;
    for (let i = 0; i < 5; i++) rateLimit(a, 5, 60_000);
    expect(rateLimit(a, 5, 60_000)).toBe(false);
    expect(rateLimit(b, 5, 60_000)).toBe(true);
  });

  it('resets the count once the window elapses', () => {
    vi.useFakeTimers();
    const key = `window:${Math.random()}`;
    for (let i = 0; i < 3; i++) rateLimit(key, 3, 1000);
    expect(rateLimit(key, 3, 1000)).toBe(false);

    vi.advanceTimersByTime(1001);
    expect(rateLimit(key, 3, 1000)).toBe(true);
  });
});
