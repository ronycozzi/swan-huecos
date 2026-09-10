'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { GoogleAnalytics } from '@next/third-parties/google';

import { Button } from '@/components/ui/button';
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  gaMeasurementId,
} from '@/lib/analytics/config';
import {
  createAnalyticsConsentStore,
  shouldRestartAnalyticsDocument,
  type AnalyticsConsentChoice,
} from '@/lib/analytics/consent-store';
import { publicLocalePath, type Locale } from '@/lib/i18n/locale-client';

type ConsentSnapshot = AnalyticsConsentChoice | 'unset' | 'loading';

const CONSENT_CHANGE_EVENT = 'swan:analytics-consent-change';
const consentStore = createAnalyticsConsentStore();

function readConsent(): ConsentSnapshot {
  return consentStore.read(() => window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY));
}

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener('storage', onStoreChange);
  window.addEventListener(CONSENT_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('storage', onStoreChange);
    window.removeEventListener(CONSENT_CHANGE_EVENT, onStoreChange);
  };
}

function useAnalyticsConsent(): ConsentSnapshot {
  return useSyncExternalStore(subscribe, readConsent, () => 'loading');
}

function saveConsent(choice: AnalyticsConsentChoice) {
  const previous = readConsent();
  consentStore.write(choice, () =>
    window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, choice),
  );

  window.gtag?.('consent', 'update', {
    analytics_storage: choice,
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));

  // `GoogleAnalytics` uses next/script, whose script nodes stay in the
  // document after React unmounts the component. If a visitor had accepted
  // and now revokes, a hard reload is the dependable way to start with no GA
  // loader at all. It never runs for the initial “Solo necesarias” choice.
  if (previous !== 'loading' && shouldRestartAnalyticsDocument(previous, choice)) {
    window.location.reload();
  }
}

/** Loads GA4 only on the public landing and only after explicit consent. */
type LocaleProps = { locale?: Locale };

export function PublicAnalytics({ locale = 'es' }: LocaleProps) {
  const consent = useAnalyticsConsent();

  if (!gaMeasurementId) return null;

  return (
    <>
      {consent === 'granted' ? <GoogleAnalytics gaId={gaMeasurementId} /> : null}
      {consent === 'unset' ? <ConsentBanner locale={locale} /> : null}
    </>
  );
}

function ConsentBanner({ locale }: { locale: Locale }) {
  const english = locale === 'en';

  return (
    <aside
      aria-labelledby="analytics-consent-title"
      className="fixed inset-x-3 bottom-3 z-[1000] mx-auto max-w-3xl border border-border-strong bg-surface-solid p-5 shadow-[var(--shadow-elevated)] sm:inset-x-6 sm:bottom-6 sm:p-6"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <h2
            id="analytics-consent-title"
            className="font-display text-xl font-medium text-text-primary"
          >
            {english ? 'Website analytics' : 'Analítica del sitio'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-text-secondary">
            {english
              ? 'With your permission, we use Google Analytics to understand which sections work and how many bookings are completed. We do not send your form details. Read our '
              : 'Con tu permiso usamos Google Analytics para saber qué secciones funcionan y cuántas reservas se completan. No enviamos tus datos del formulario. Podés consultar la '}
            <Link
              href={publicLocalePath(locale, '/privacidad')}
              className="text-champagne-dark underline underline-offset-4 hover:text-text-primary"
            >
              {english ? 'privacy policy' : 'política de privacidad'}
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 flex-col-reverse gap-2 min-[420px]:flex-row">
          <Button variant="secondary" size="sm" onClick={() => saveConsent('denied')}>
            {english ? 'Necessary only' : 'Solo necesarias'}
          </Button>
          <Button size="sm" onClick={() => saveConsent('granted')}>
            {english ? 'Accept analytics' : 'Aceptar analítica'}
          </Button>
        </div>
      </div>
    </aside>
  );
}

export function AnalyticsConsentSettings({ locale = 'es' }: LocaleProps) {
  const consent = useAnalyticsConsent();
  const english = locale === 'en';

  if (!gaMeasurementId || consent === 'loading') return null;

  return (
    <div className="mt-2 border border-border bg-bg-secondary p-5">
      <p className="text-sm leading-relaxed text-text-secondary" aria-live="polite">
        {english ? 'Current preference: ' : 'Preferencia actual: '}
        <strong className="font-medium text-text-primary">
          {consent === 'granted'
            ? english
              ? 'analytics accepted'
              : 'analítica aceptada'
            : consent === 'denied'
              ? english
                ? 'necessary cookies only'
                : 'solo cookies necesarias'
              : english
                ? 'not selected'
                : 'sin elegir'}
        </strong>
        .
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => saveConsent('granted')}>
          {english ? 'Accept analytics' : 'Aceptar analítica'}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => saveConsent('denied')}>
          {english ? 'Decline or withdraw consent' : 'Rechazar o retirar permiso'}
        </Button>
      </div>
    </div>
  );
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}
