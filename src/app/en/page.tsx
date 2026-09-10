import type { Metadata } from 'next';

import { PublicHome } from '@/components/public/public-home';
import { siteContent } from '@/lib/data/site-content';

export const revalidate = 3600;

const ENGLISH_HOME_TITLE = `${siteContent.brand.name} | Treatments, Pilates and beauty`;

export const metadata: Metadata = {
  // The root layout owns a title template for inner pages. This is already
  // the full, branded home-page title, so mark it absolute instead of
  // emitting the brand a second time ("… · Swan Estética").
  title: { absolute: ENGLISH_HOME_TITLE },
  description:
    'Facial and body treatments, Pilates, nails, lashes and laser hair removal with online booking.',
  alternates: {
    canonical: '/en',
    languages: {
      'es-AR': '/',
      en: '/en',
    },
  },
  openGraph: {
    title: ENGLISH_HOME_TITLE,
    description:
      'Facial and body treatments, Pilates, nails, lashes and laser hair removal with online booking.',
    url: '/en',
    type: 'website',
    locale: 'en_US',
    alternateLocale: ['es_AR'],
  },
  twitter: {
    card: 'summary_large_image',
    title: ENGLISH_HOME_TITLE,
    description:
      'Facial and body treatments, Pilates, nails, lashes and laser hair removal with online booking.',
  },
};

export default function EnglishHomePage() {
  return <PublicHome locale="en" />;
}
