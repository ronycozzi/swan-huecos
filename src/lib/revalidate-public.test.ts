import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));

import { revalidatePublicLanding } from './revalidate-public';

describe('revalidatePublicLanding', () => {
  beforeEach(() => {
    mocks.revalidatePath.mockClear();
  });

  it('keeps both localized landing routes fresh after a public catalog change', () => {
    revalidatePublicLanding();

    expect(mocks.revalidatePath.mock.calls).toEqual([['/'], ['/en'], ['/sitemap.xml']]);
  });

  it('also refreshes both localized privacy pages when contact content changes', () => {
    revalidatePublicLanding({ privacy: true });

    expect(mocks.revalidatePath.mock.calls).toEqual([
      ['/'],
      ['/en'],
      ['/sitemap.xml'],
      ['/privacidad'],
      ['/en/privacidad'],
    ]);
  });
});
