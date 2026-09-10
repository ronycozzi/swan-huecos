import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Prisma } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { siteContent as defaults } from '@/lib/data/site-content';
import { getSiteContent } from '@/lib/queries/site-content';

describe('getSiteContent malformed JSON recovery', () => {
  let original: Prisma.JsonValue | undefined;
  let existed = false;

  beforeEach(async () => {
    const row = await db.siteContent.findUnique({ where: { key: 'footer' } });
    existed = Boolean(row);
    original = row?.value;
  });

  afterEach(async () => {
    if (existed && original !== undefined) {
      await db.siteContent.upsert({
        where: { key: 'footer' },
        update: { value: original as Prisma.InputJsonValue },
        create: { key: 'footer', value: original as Prisma.InputJsonValue },
      });
    } else {
      await db.siteContent.deleteMany({ where: { key: 'footer' } });
    }
  });

  it('keeps valid fields and falls back field-by-field for invalid values', async () => {
    await db.siteContent.upsert({
      where: { key: 'footer' },
      update: {
        value: { whatsapp: 123, instagram: '@swan.test', address: ['malformada'], hours: null },
      },
      create: {
        key: 'footer',
        value: { whatsapp: 123, instagram: '@swan.test', address: ['malformada'], hours: null },
      },
    });

    const content = await getSiteContent();

    expect(content.footer.whatsapp).toBe(defaults.footer.whatsapp);
    expect(content.footer.instagram).toBe('@swan.test');
    expect(content.footer.address).toBe(defaults.footer.address);
    expect(content.footer.hours).toBe(defaults.footer.hours);
    expect(content.footer.legalNote).toBe(defaults.footer.legalNote);
  });
});
