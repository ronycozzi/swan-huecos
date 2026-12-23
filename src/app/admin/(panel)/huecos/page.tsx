import type { Metadata } from 'next';

import { GapsBoard } from '@/components/admin/gaps/gaps-board';
import { requireAdmin } from '@/lib/auth/require-admin';
import { db } from '@/lib/db';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import { getLocalePreference } from '@/lib/i18n/locale';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Huecos', 'Open slots') };
}

export default async function AdminHuecosPage() {
  await requireAdmin();
  const [services, professionals] = await Promise.all([
    db.service.findMany({
      where: { active: true, mode: 'individual' },
      select: { id: true, name: true },
      orderBy: { displayOrder: 'asc' },
    }),
    db.professional.findMany({
      where: { active: true, services: { some: { service: { mode: 'individual' } } } },
      select: { id: true, name: true },
      orderBy: { displayOrder: 'asc' },
    }),
  ]);

  return <GapsBoard services={services} professionals={professionals} />;
}
