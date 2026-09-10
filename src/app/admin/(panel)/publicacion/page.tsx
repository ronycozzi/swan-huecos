import type { Metadata } from 'next';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import {
  getLaunchReadiness,
  summarizeReadiness,
  type ReadinessCheck,
} from '@/lib/launch-readiness';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import type { Locale } from '@/lib/i18n/locale-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Publicación', 'Publishing') };
}

export default async function AdminPublicacionPage() {
  const locale = await getLocalePreference();
  const { text: t } = getAdminMessages(locale);
  const checks = await getLaunchReadiness(locale);
  const summary = summarizeReadiness(checks);

  const blockers = checks.filter((c) => !c.done && c.severity === 'blocker');
  const warnings = checks.filter((c) => !c.done && c.severity === 'warning');
  const done = checks.filter((c) => c.done);

  return (
    <div>
      <h1 className="font-display text-2xl font-medium text-text-primary">
        {t('Publicación', 'Publishing')}
      </h1>
      <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-text-secondary">
        {t(
          'Lo que falta para que el sitio esté listo para clientas reales. La web oculta los datos sin completar en vez de mostrarlos a medias — se ve terminada aunque no lo esté, así que esta es la única pantalla donde los huecos aparecen.',
          'What remains before the site is ready for real clients. The website hides incomplete details instead of showing them halfway — it looks finished even when it is not, so this is the one screen where gaps appear.',
        )}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {blockers.length === 0 ? (
          <Badge tone="success">{t('Sin bloqueantes', 'No blockers')}</Badge>
        ) : (
          <Badge tone="danger">
            {blockers.length === 1
              ? t('1 bloqueante', '1 blocker')
              : t(`${blockers.length} bloqueantes`, `${blockers.length} blockers`)}
          </Badge>
        )}
        {warnings.length > 0 ? (
          <Badge tone="warning">
            {warnings.length === 1
              ? t('1 recomendado', '1 recommendation')
              : t(`${warnings.length} recomendados`, `${warnings.length} recommendations`)}
          </Badge>
        ) : null}
        <span className="font-mono text-xs tabular-nums text-text-secondary">
          {t(`${summary.done}/${summary.total} listos`, `${summary.done}/${summary.total} ready`)}
        </span>
      </div>

      {blockers.length > 0 ? (
        <Group
          title={t('Bloquea la publicación', 'Blocks publishing')}
          checks={blockers}
          locale={locale}
        />
      ) : null}
      {warnings.length > 0 ? (
        <Group
          title={t('Recomendado antes de lanzar', 'Recommended before launch')}
          checks={warnings}
          locale={locale}
        />
      ) : null}
      {done.length > 0 ? <Group title={t('Listo', 'Ready')} checks={done} locale={locale} /> : null}
    </div>
  );
}

function Group({
  title,
  checks,
  locale,
}: {
  title: string;
  checks: ReadinessCheck[];
  locale: Locale;
}) {
  const { text: t } = getAdminMessages(locale);
  return (
    <section className="mt-10">
      <h2 className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-secondary">
        {title}
      </h2>
      <ul className="mt-3 divide-y divide-border border border-border bg-surface-solid">
        {checks.map((check) => (
          <li
            key={check.id}
            className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-5"
          >
            <StatusMark done={check.done} severity={check.severity} locale={locale} />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-text-primary">{check.title}</p>
              <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-text-secondary">
                {check.detail}
              </p>
            </div>
            {!check.done && check.href ? (
              <Link
                href={check.href}
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
              >
                {check.hrefLabel ?? t('Completar', 'Complete')}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Shape as well as colour: a red dot and a green dot are the same dot to
 * anyone who can't tell them apart, and this page is a list of things that
 * are or aren't done — exactly the case where colour alone would carry all
 * the meaning.
 */
function StatusMark({
  done,
  severity,
  locale,
}: {
  done: boolean;
  severity: ReadinessCheck['severity'];
  locale: Locale;
}) {
  const { text: t } = getAdminMessages(locale);
  if (done) {
    return (
      <span
        role="img"
        aria-label={t('Listo', 'Ready')}
        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-success/40 bg-success-surface text-success"
      >
        <svg
          viewBox="0 0 16 16"
          className="h-3 w-3"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          aria-hidden
        >
          <path d="M4 8.5L6.5 11L12 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }

  const isBlocker = severity === 'blocker';
  return (
    <span
      // role="img": aria-label on a plain span names a `generic` role,
      // which ARIA prohibits — Chromium happens to expose it, other
      // assistive tech is not obliged to, and this is the only thing
      // distinguishing a blocker from a suggestion for a screen-reader user.
      role="img"
      aria-label={isBlocker ? t('Bloqueante', 'Blocker') : t('Recomendado', 'Recommended')}
      className={
        isBlocker
          ? 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-danger/40 bg-danger-surface text-danger'
          : 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-warning/40 bg-warning-surface text-warning'
      }
    >
      <svg
        viewBox="0 0 16 16"
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden
      >
        {isBlocker ? (
          <path d="M5 5L11 11M11 5L5 11" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <>
            <path d="M8 4.5v4.5" strokeLinecap="round" />
            <circle cx="8" cy="11.5" r="0.75" fill="currentColor" stroke="none" />
          </>
        )}
      </svg>
    </span>
  );
}
