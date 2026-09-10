'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';

import { Select } from '@/components/ui/select';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type ProfessionalScheduleSelectorProps = {
  professionals: { id: string; name: string }[];
  selectedId: string;
};

export function ProfessionalScheduleSelector({
  professionals,
  selectedId,
}: ProfessionalScheduleSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { text: t } = getAdminMessages(useLocale());

  return (
    <Select
      label={t('Profesional', 'Professional')}
      value={selectedId}
      onChange={(e) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('profesional', e.target.value);
        router.push(`${pathname}?${params.toString()}`);
      }}
    >
      {professionals.map((professional) => (
        <option key={professional.id} value={professional.id}>
          {professional.name}
        </option>
      ))}
    </Select>
  );
}
