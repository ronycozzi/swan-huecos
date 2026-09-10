import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  serviceUpdate: vi.fn(),
  professionalUpdate: vi.fn(),
  exceptionDeleteMany: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/lib/auth/require-admin', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/lib/db', () => ({
  db: {
    service: { update: mocks.serviceUpdate },
    professional: { update: mocks.professionalUpdate },
    availabilityException: { deleteMany: mocks.exceptionDeleteMany },
  },
}));

import { deleteException } from './admin-schedule';
import { toggleProfessionalActive, toggleProfessionalVisible } from './admin-professionals';
import { toggleServiceActive, toggleServiceFeatured } from './admin-services';

describe('admin Server Action input validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ id: 'admin-1' });
  });

  it('does not send malformed toggle arguments to Prisma', async () => {
    await toggleServiceActive('../service', true);
    await toggleServiceFeatured('service-1', 'true' as unknown as boolean);
    await toggleProfessionalActive('../professional', false);
    await toggleProfessionalVisible('professional-1', 1 as unknown as boolean);

    expect(mocks.serviceUpdate).not.toHaveBeenCalled();
    expect(mocks.professionalUpdate).not.toHaveBeenCalled();
  });

  it('does not send a malformed exception id to Prisma', async () => {
    await deleteException('../exception');

    expect(mocks.exceptionDeleteMany).not.toHaveBeenCalled();
  });
});
