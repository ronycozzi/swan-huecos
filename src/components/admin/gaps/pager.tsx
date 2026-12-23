'use client';

import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

type PagerProps = {
  label: string;
  page: number;
  pages: number;
  onChange: (page: number) => void;
};

export function Pager({ label, page, pages, onChange }: PagerProps) {
  const { text: t } = getAdminMessages(useLocale());
  if (pages <= 1) return null;
  return (
    <nav
      aria-label={label}
      className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5"
    >
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t('Anterior', 'Previous')}
      </Button>
      <p className="text-sm tabular-nums text-text-secondary">
        {t(`Página ${page} de ${pages}`, `Page ${page} of ${pages}`)}
      </p>
      <Button
        variant="secondary"
        size="sm"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        {t('Siguiente', 'Next')}
      </Button>
    </nav>
  );
}
