import { LocaleProvider } from '@/components/i18n/locale-provider';
import type { ReactNode } from 'react';

/** Keeps the document language aligned with the English route after hydration. */
export default function EnglishLayout({ children }: { children: ReactNode }) {
  return <LocaleProvider locale="en">{children}</LocaleProvider>;
}
