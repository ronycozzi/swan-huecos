import { describe, expect, it } from 'vitest';

import { normalizeGoogleSiteVerification } from '@/lib/google-search-console';

describe('normalizeGoogleSiteVerification', () => {
  it('accepts a verification token', () => {
    expect(normalizeGoogleSiteVerification('abcDEF_123-xyz')).toBe('abcDEF_123-xyz');
  });

  it('extracts the token when the complete Search Console tag is pasted', () => {
    expect(
      normalizeGoogleSiteVerification(
        '<meta name="google-site-verification" content="abcDEF_123-xyz" />',
      ),
    ).toBe('abcDEF_123-xyz');
  });

  it.each([undefined, '', 'short', '<script>alert(1)</script>', 'token with spaces'])(
    'rejects an absent or malformed value: %s',
    (value) => {
      expect(normalizeGoogleSiteVerification(value)).toBeNull();
    },
  );
});

