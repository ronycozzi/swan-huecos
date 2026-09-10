import { describe, expect, it } from 'vitest';

import { authConfig } from './auth.config';

const authorized = authConfig.callbacks?.authorized;

async function check(pathname: string, role?: 'admin' | 'staff') {
  if (!authorized) throw new Error('authorized callback missing');
  return authorized({
    auth: role ? { user: { role } } : null,
    request: { nextUrl: new URL(`https://swan.test${pathname}`) },
  } as never);
}

describe('admin proxy authorization', () => {
  it('keeps login reachable even when the JWT still says admin', async () => {
    await expect(check('/admin/login', 'admin')).resolves.toBe(true);
  });

  it('only lets an admin JWT reach protected admin routes', async () => {
    await expect(check('/admin', 'admin')).resolves.toBe(true);
    await expect(check('/admin', 'staff')).resolves.toBe(false);
    await expect(check('/admin')).resolves.toBe(false);
  });
});
