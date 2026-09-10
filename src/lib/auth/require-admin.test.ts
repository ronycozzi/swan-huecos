import { beforeEach, describe, expect, it, vi } from 'vitest';

const { authMock, findFirstMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  findFirstMock: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth: authMock }));
vi.mock('@/lib/db', () => ({
  db: { user: { findFirst: findFirstMock } },
}));

import { isAdminSession, requireAdmin } from './require-admin';

describe('requireAdmin session invalidation', () => {
  beforeEach(() => {
    authMock.mockReset();
    findFirstMock.mockReset();
  });

  it('rejects legacy or stale JWTs that carry no session version', async () => {
    authMock.mockResolvedValue({ user: { id: 'admin-1', role: 'admin' } });

    await expect(requireAdmin()).rejects.toThrow('No autorizado');
    expect(findFirstMock).not.toHaveBeenCalled();
  });

  it('checks the token version against the authoritative active admin row', async () => {
    authMock.mockResolvedValue({
      user: { id: 'admin-1', role: 'admin', sessionVersion: 4 },
    });
    findFirstMock.mockResolvedValue(null);

    expect(await isAdminSession()).toBe(false);
    expect(findFirstMock).toHaveBeenCalledWith({
      where: { id: 'admin-1', role: 'admin', active: true, sessionVersion: 4 },
      select: { id: true, email: true, name: true, role: true, sessionVersion: true },
    });
  });

  it('accepts only the matching active admin row', async () => {
    const admin = {
      id: 'admin-1',
      email: 'admin@test.local',
      name: 'Admin',
      role: 'admin',
      sessionVersion: 5,
    };
    authMock.mockResolvedValue({
      user: { id: 'admin-1', role: 'admin', sessionVersion: 5 },
    });
    findFirstMock.mockResolvedValue(admin);

    await expect(requireAdmin()).resolves.toEqual(admin);
  });
});
