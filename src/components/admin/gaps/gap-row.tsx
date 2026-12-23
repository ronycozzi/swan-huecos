'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { DayRuler } from '@/components/admin/gaps/day-ruler';
import {
  formatClock,
  formatDuration,
  formatWhen,
  waitingSinceLabel,
  windowLabel,
} from '@/components/admin/gaps/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';
import { siteContent } from '@/lib/data/site-content';
import type { Gap, GapList, WaitlistEntryView } from '@/lib/gaps/schema';
import { getAdminMessages } from '@/lib/i18n/admin-messages';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export type Recovery = { entry: WaitlistEntryView; saved: boolean };

type GapRowProps = {
  gap: Gap;
  day: GapList['day'];
  candidates: WaitlistEntryView[];
  now: Date;
  open: boolean;
  onToggle: () => void;
  onAssign: (entry: WaitlistEntryView) => void;
  /** Ya se le dio a alguien. `saved` en false: el servidor todavía no contestó. */
  recovery?: Recovery;
};

export function GapRow({
  gap,
  day,
  candidates,
  now,
  open,
  onToggle,
  onAssign,
  recovery,
}: GapRowProps) {
  const messages = getAdminMessages(useLocale());
  const { text: t, plural, dateLocale } = messages;
  const panelId = useId();
  const [previewId, setPreviewId] = useState<string>();
  const statusRef = useRef<HTMLParagraphElement>(null);
  const recovered = recovery !== undefined;

  // El botón que se acaba de apretar deja de existir. Sin esto, quien usa
  // teclado vuelve al principio de la página después de cada turno.
  useEffect(() => {
    if (recovered) statusRef.current?.focus();
  }, [recovered]);

  // Un servicio más corto que el hueco no lo ocupa entero.
  const range = {
    start: gap.start,
    end: recovery ? gap.start + recovery.entry.durationMinutes : gap.end,
  };
  const when = formatWhen(gap.startsAt, dateLocale);
  const brand = siteContent.brand.name;
  const previewed = candidates.find((entry) => entry.id === previewId) ?? candidates[0];

  const offerLink = (entry: WaitlistEntryView) =>
    buildWhatsAppLink(
      entry.phone,
      t(
        `¡Hola ${entry.firstName}! Te escribimos de ${brand}: se liberó un lugar para ${entry.serviceName} el ${when}, con ${gap.professionalName}. ¿Te sirve?`,
        `Hello ${entry.firstName}! We are writing from ${brand}: a spot opened up for ${entry.serviceName} on ${when}, with ${gap.professionalName}. Does it work for you?`,
      ),
    );

  return (
    <li className="grid grid-cols-[3.5rem_1fr] gap-x-3 px-4 py-5 sm:grid-cols-[4.5rem_1fr] sm:gap-x-4 sm:px-5">
      <div className="pt-0.5 text-right">
        <p className="whitespace-nowrap font-mono text-xl font-medium leading-none tracking-tight tabular-nums text-text-primary sm:text-2xl">
          {formatClock(gap.start)}
        </p>
        <p className="mt-1.5 whitespace-nowrap font-mono text-[0.6875rem] tabular-nums text-text-secondary">
          {formatClock(range.end)}
        </p>
      </div>

      <div className="min-w-0 border-l border-border pl-4 sm:pl-5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-medium leading-snug tracking-[-0.01em] text-text-primary sm:text-xl">
              {recovery ? recovery.entry.serviceName : gap.serviceName}
            </h3>
            <p className="mt-1 text-sm text-text-secondary">
              {gap.professionalName}
              <span className="sm:sr-only">
                {' '}
                · {formatDuration(gap.end - gap.start)} {t('libres', 'open')}
              </span>
            </p>
          </div>
          {recovery ? (
            <Badge tone="success">{t('Recuperado', 'Recovered')}</Badge>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              tone={candidates.length > 0 ? 'champagne' : undefined}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={onToggle}
            >
              {candidates.length === 0
                ? t('Nadie en espera', 'Nobody waiting')
                : plural(
                    candidates.length,
                    '1 persona puede venir',
                    `${candidates.length} personas pueden venir`,
                    '1 person can come',
                    `${candidates.length} people can come`,
                  )}
            </Button>
          )}
        </div>

        <DayRuler
          day={day}
          booked={gap.booked}
          gap={range}
          recovered={recovered}
          previewMinutes={open ? previewed?.durationMinutes : undefined}
        />

        {recovery ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p
              ref={statusRef}
              tabIndex={-1}
              className="text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-dark"
            >
              {t('El turno es de ', 'The appointment goes to ')}
              <strong className="font-semibold">
                {recovery.entry.firstName} {recovery.entry.lastName}
              </strong>
              .
            </p>
            {recovery.saved ? (
              <Button
                href={buildWhatsAppLink(
                  recovery.entry.phone,
                  t(
                    `¡Listo ${recovery.entry.firstName}! Te esperamos en ${brand} para ${recovery.entry.serviceName} el ${when}, con ${gap.professionalName}.`,
                    `All set ${recovery.entry.firstName}! See you at ${brand} for ${recovery.entry.serviceName} on ${when}, with ${gap.professionalName}.`,
                  ),
                )}
                target="_blank"
                rel="noopener noreferrer"
                variant="secondary"
                size="sm"
              >
                {t('Avisarle por WhatsApp', 'Notify via WhatsApp')}
              </Button>
            ) : null}
          </div>
        ) : null}

        <div id={panelId} hidden={!open || recovered}>
          {candidates.length === 0 ? (
            <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-text-secondary">
              {t(
                `Nadie de la espera entra en este lugar. Tiene que querer algo que haga ${gap.professionalName}, que dure hasta ${formatDuration(gap.end - gap.start)}, y poder en ese horario.`,
                `Nobody on the waiting list fits here. They need to want something ${gap.professionalName} does, up to ${formatDuration(gap.end - gap.start)} long, at that time of day.`,
              )}
            </p>
          ) : (
            <ul
              aria-label={t('Quién puede venir', 'Who can come')}
              className="mt-3 divide-y divide-border border-t border-border"
            >
              {candidates.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-col gap-x-4 gap-y-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  onMouseEnter={() => setPreviewId(entry.id)}
                  onFocus={() => setPreviewId(entry.id)}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text-primary">
                      {entry.firstName} {entry.lastName}
                    </p>
                    <p className="mt-0.5 text-sm text-text-secondary">
                      {entry.serviceName}, {formatDuration(entry.durationMinutes)} ·{' '}
                      {windowLabel(entry.window, messages)} · {t('espera', 'waiting')}{' '}
                      {waitingSinceLabel(entry.waitingSince, now, messages)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      href={offerLink(entry)}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="secondary"
                      size="sm"
                    >
                      {t('Preguntarle', 'Ask')}
                      <span className="sr-only">
                        {t(
                          ` a ${entry.firstName} ${entry.lastName} por WhatsApp`,
                          ` ${entry.firstName} ${entry.lastName} on WhatsApp`,
                        )}
                      </span>
                    </Button>
                    <Button size="sm" onClick={() => onAssign(entry)}>
                      {t('Dar el turno', 'Give the slot')}
                      <span className="sr-only">
                        {t(
                          ` a ${entry.firstName} ${entry.lastName}`,
                          ` to ${entry.firstName} ${entry.lastName}`,
                        )}
                      </span>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}
