import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { formatPrice } from '@/lib/format';
import { getAllAddOnsAdmin } from '@/lib/queries/admin-catalog';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Adicionales', 'Add-ons') };
}

export default async function AdminAddOnsPage() {
  const [addOns, locale] = await Promise.all([getAllAddOnsAdmin(), getLocalePreference()]);
  const { text: t } = getAdminMessages(locale);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-text-primary">
            {t('Adicionales', 'Add-ons')}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {t(
              'Opciones que se suman al presupuesto de un servicio.',
              'Options added to a service quote.',
            )}
          </p>
        </div>
        <Button href="/admin/adicionales/nuevo">{t('Nuevo adicional', 'New add-on')}</Button>
      </div>
      <div className="mt-6 border border-border bg-surface-solid">
        {addOns.length === 0 ? (
          <EmptyState
            title={t('Todavía no hay adicionales', 'There are no add-ons yet')}
            description={t(
              'Creá el primero y asignalo a los servicios donde debe aparecer.',
              'Create the first one and assign it to the services where it should appear.',
            )}
          />
        ) : (
          <ul className="divide-y divide-border">
            {addOns.map((addOn) => (
              <li key={addOn.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <Link
                    href={`/admin/adicionales/${addOn.id}`}
                    className="font-medium text-text-primary hover:text-champagne-dark"
                  >
                    {addOn.name}
                  </Link>
                  <p className="mt-1 text-sm text-text-secondary">
                    {addOn.services.length
                      ? addOn.services.map(({ service }) => service.name).join(', ')
                      : t('Sin servicios asignados', 'No services assigned')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-wine">
                    {formatPrice(Number(addOn.price), locale)}
                  </span>
                  <Badge tone={addOn.active ? 'success' : 'neutral'}>
                    {addOn.active ? t('Activo', 'Active') : t('Inactivo', 'Inactive')}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
