import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  compare: vi.fn(),
  hash: vi.fn(),
  signOut: vi.fn(),
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  requireAdmin: vi.fn(),
  logAudit: vi.fn(),
  rateLimit: vi.fn(),
  getClientIp: vi.fn(),
}));

vi.mock('bcryptjs', () => ({
  default: { compare: mocks.compare, hash: mocks.hash },
}));
vi.mock('@/auth', () => ({ signOut: mocks.signOut }));
vi.mock('@/lib/db', () => ({
  db: { user: { findUnique: mocks.findUnique, updateMany: mocks.updateMany } },
}));
vi.mock('@/lib/auth/require-admin', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }));
vi.mock('@/lib/rate-limit', () => ({
  rateLimit: mocks.rateLimit,
  // El limitador ahora particiona el cupo por sujeto (ver subjectNamespace):
  // el mock tiene que exportarlo o la acción falla al importarlo.
  subjectNamespace: (prefix: string, subject: string) => `${prefix}-${subject}`,
}));
vi.mock('@/lib/request-ip', () => ({ getClientIp: mocks.getClientIp }));

import { changeOwnPassword } from './admin-account';

describe('changeOwnPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ id: 'admin-1', sessionVersion: 3 });
    mocks.getClientIp.mockResolvedValue('127.0.0.1');
    mocks.rateLimit.mockResolvedValue(true);
    mocks.findUnique.mockResolvedValue({
      id: 'admin-1',
      active: true,
      passwordHash: 'old-hash',
    });
    mocks.compare.mockResolvedValue(true);
    mocks.hash.mockResolvedValue('new-hash');
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.logAudit.mockResolvedValue(undefined);
    mocks.signOut.mockResolvedValue(undefined);
  });

  it('rotates the session version and signs out after changing the password', async () => {
    const form = new FormData();
    form.set('currentPassword', 'frase anterior segura');
    form.set('newPassword', 'frase nueva muy segura');
    form.set('confirmPassword', 'frase nueva muy segura');

    await changeOwnPassword(undefined, form);

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: 'admin-1', passwordHash: 'old-hash', sessionVersion: 3 },
      data: { passwordHash: 'new-hash', sessionVersion: { increment: 1 } },
    });
    expect(mocks.signOut).toHaveBeenCalledWith({ redirectTo: '/admin/login' });
  });

  it('rejects a current password beyond bcrypt safe bytes before comparing it', async () => {
    const form = new FormData();
    form.set('currentPassword', 'a'.repeat(73));
    form.set('newPassword', 'frase nueva muy segura');
    form.set('confirmPassword', 'frase nueva muy segura');

    await expect(changeOwnPassword(undefined, form)).resolves.toBe(
      'La contraseña actual no es correcta.',
    );
    expect(mocks.compare).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it('does not overwrite a password changed concurrently after verification', async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    const form = new FormData();
    form.set('currentPassword', 'frase anterior segura');
    form.set('newPassword', 'frase nueva muy segura');
    form.set('confirmPassword', 'frase nueva muy segura');

    await expect(changeOwnPassword(undefined, form)).resolves.toContain(
      'cambiaron mientras guardabas',
    );
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});
