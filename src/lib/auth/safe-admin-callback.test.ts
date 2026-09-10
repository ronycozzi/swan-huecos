import { describe, expect, it } from 'vitest';

import { safeAdminCallbackUrl } from './safe-admin-callback';

describe('safeAdminCallbackUrl', () => {
  it('preserves an internal admin route', () => {
    expect(safeAdminCallbackUrl('/admin/servicios?tab=active')).toBe('/admin/servicios?tab=active');
  });

  it('discards absolute hosts and rejects protocol-relative and non-admin redirects', () => {
    expect(safeAdminCallbackUrl('https://example.com/admin/servicios?tab=active')).toBe(
      '/admin/servicios?tab=active',
    );
    expect(safeAdminCallbackUrl('//example.com/admin')).toBe('/admin');
    expect(safeAdminCallbackUrl('/administrator')).toBe('/admin');
    expect(safeAdminCallbackUrl('/')).toBe('/admin');
  });
});
