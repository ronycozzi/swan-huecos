'use client';

import { useActionState, useEffect, useRef, useState } from 'react';

import {
  Table,
  TableHead,
  TableHeadCell,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { ExceptionRowDelete } from '@/components/admin/exception-row-delete';
import { createException } from '@/lib/actions/admin-schedule';
import {
  ConfirmAffectedNotice,
  isConfirmationRequest,
} from '@/components/admin/confirm-affected-notice';
import { useSaveToast } from '@/lib/hooks/use-save-toast';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

// `AvailabilityException.date` is a @db.Date column — a pure calendar date
// with no time-of-day meaning, stored/read as UTC midnight. Formatting it in
// the local timezone would show the wrong day for any negative UTC offset
// (e.g. Argentina, UTC-3) — force UTC so the calendar date reads correctly.
export type ExceptionRow = {
  id: string;
  date: Date;
  isClosed: boolean;
  startsAt: string | null;
  endsAt: string | null;
  reason: string | null;
  professional: { name: string } | null;
};

type ExceptionsPanelProps = {
  exceptions: ExceptionRow[];
  professionals: { id: string; name: string }[];
  /** Días de la semana que alguna profesional activa trabaja habitualmente. */
  staffedWeekdays: number[];
};

/** UTC key — `date` is a @db.Date, so local getters would shift the day. */
function dateKey(date: Date): string {
  return `${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`;
}

/**
 * Business-wide "apertura especial" rows that nobody is scheduled to work.
 *
 * Opening the salon is only half of it. Slots come from a PROFESSIONAL's
 * working window, and nobody has weekly availability for a weekday the
 * business never opens — so a business-only exception left the date
 * unbookable. The public calendar now keeps that day disabled rather than
 * offering a dead end, which is right for the client but leaves the owner
 * with a saved, listed exception and no visible reason it does nothing.
 * This is that reason.
 */
function findUnstaffedOpenings(exceptions: ExceptionRow[], staffedWeekdays: number[]): Set<string> {
  const isOpenWithHours = (row: ExceptionRow) =>
    !row.isClosed && Boolean(row.startsAt) && Boolean(row.endsAt);

  const staffedDates = new Set(
    exceptions
      .filter((row) => row.professional && isOpenWithHours(row))
      .map((row) => dateKey(row.date)),
  );
  // Mismo criterio que `getExceptionalOpenDates`: una profesional que ya
  // tiene ese día en su horario habitual cubre la apertura sin necesidad de
  // una excepción propia. Sin esto el cartel acusaba de "nadie tiene horario
  // cargado" a un día que sí lo tenía, y mandaba a la dueña a buscar el
  // problema donde no estaba.
  const weekly = new Set(staffedWeekdays);
  const isStaffed = (row: ExceptionRow) =>
    staffedDates.has(dateKey(row.date)) || weekly.has(row.date.getUTCDay());

  return new Set(
    exceptions
      .filter((row) => !row.professional && isOpenWithHours(row) && !isStaffed(row))
      .map((row) => row.id),
  );
}

function UnstaffedOpeningNote({ text }: { text: (spanish: string, english: string) => string }) {
  return (
    <p className="mt-1.5 max-w-[52ch] border-l-2 border-warning bg-warning-surface px-3 py-2 text-xs leading-relaxed text-warning">
      {text(
        'Abriste el negocio ese día, pero ninguna profesional tiene horario cargado. Nadie puede reservar todavía: agregá una excepción más, con alcance en la profesional que vaya a trabajar.',
        'You opened the business that day, but no professional has availability set. Nobody can book yet: add another exception scoped to the professional who will work.',
      )}
    </p>
  );
}

export function ExceptionsPanel({
  exceptions,
  professionals,
  staffedWeekdays,
}: ExceptionsPanelProps) {
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  const dateFormatter = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const unstaffedOpenings = findUnstaffedOpenings(exceptions, staffedWeekdays);
  const [error, formAction, isPending] = useActionState(createException, undefined);
  useSaveToast(isPending, error);
  const [isClosed, setIsClosed] = useState(true);
  const formRef = useRef<HTMLFormElement>(null);
  const wasPending = useRef(false);
  // This is the one form in the panel that WANTS to clear itself, and only
  // after a successful save. Since `onReset` below now cancels React 19's
  // unconditional post-submit reset (which was wiping the date, times and
  // motivo on "el fin debe ser después del inicio"), the deliberate reset
  // has to open the gate for itself. `reset()` fires its event
  // synchronously, so the window stays inside this call.
  const allowReset = useRef(false);

  // Inputs here are uncontrolled with no `key`/remount on submit (unlike the
  // list above, which does refresh via `revalidatePath`), so a successful
  // save otherwise left every field — including the date — holding exactly
  // what was just submitted. Adding a second exception right after meant
  // re-typing every field from scratch, and it was easy to only change the
  // reason and forget the date was stale, silently creating a duplicate for
  // the same day. (Duplicates are now also blocked at the DB level by two
  // partial unique indexes — one per scope, since Postgres treats NULL
  // professionalId values as distinct — but clearing the form is still what
  // keeps the admin from hitting that error in the first place.)
  useEffect(() => {
    if (wasPending.current && !isPending && !error) {
      allowReset.current = true;
      formRef.current?.reset();
      allowReset.current = false;
      setIsClosed(true);
    }
    wasPending.current = isPending;
  }, [isPending, error]);

  return (
    <div className="flex flex-col gap-8">
      {exceptions.length === 0 ? (
        <div className="border border-border bg-surface-solid">
          <EmptyState
            title={t('No hay excepciones cargadas', 'There are no exceptions yet')}
            description={t(
              'Agregá feriados, vacaciones o bloqueos puntuales con el formulario de abajo.',
              'Add holidays, vacations, or one-off blocks with the form below.',
            )}
          />
        </div>
      ) : (
        <>
          {/* Table needs 720px+ to stay readable — same stacked-card mobile
              layout already proven on Servicios/Reservas/Dashboard. */}
          <ul className="divide-y divide-border border border-border bg-surface-solid lg:hidden">
            {exceptions.map((exception) => (
              <li key={exception.id} className="flex flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm tabular-nums text-text-primary">
                      {dateFormatter.format(exception.date)}
                    </p>
                    <p className="mt-0.5 text-sm text-text-secondary">
                      {exception.professional
                        ? exception.professional.name
                        : t('Todo el negocio', 'Entire business')}
                    </p>
                  </div>
                  <Badge tone={exception.isClosed ? 'danger' : 'warning'} className="shrink-0">
                    {exception.isClosed
                      ? t('Cerrado', 'Closed')
                      : `${exception.startsAt ?? '—'}–${exception.endsAt ?? '—'}`}
                  </Badge>
                </div>
                {exception.reason ? (
                  <p className="text-sm text-text-secondary">{exception.reason}</p>
                ) : null}
                {unstaffedOpenings.has(exception.id) ? <UnstaffedOpeningNote text={t} /> : null}
                <div className="pt-1">
                  <ExceptionRowDelete id={exception.id} />
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden lg:block">
            <Table>
              <TableHead>
                <TableHeadCell>{t('Fecha', 'Date')}</TableHeadCell>
                <TableHeadCell>{t('Alcance', 'Scope')}</TableHeadCell>
                <TableHeadCell>{t('Tipo', 'Type')}</TableHeadCell>
                <TableHeadCell>{t('Motivo', 'Reason')}</TableHeadCell>
                <TableHeadCell>{t('Acciones', 'Actions')}</TableHeadCell>
              </TableHead>
              <TableBody>
                {exceptions.map((exception) => (
                  <TableRow key={exception.id}>
                    <TableCell className="font-mono tabular-nums">
                      {dateFormatter.format(exception.date)}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {exception.professional
                        ? exception.professional.name
                        : t('Todo el negocio', 'Entire business')}
                    </TableCell>
                    <TableCell>
                      <Badge tone={exception.isClosed ? 'danger' : 'warning'}>
                        {exception.isClosed
                          ? t('Cerrado', 'Closed')
                          : `${exception.startsAt ?? '—'}–${exception.endsAt ?? '—'}`}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {exception.reason ?? '—'}
                      {unstaffedOpenings.has(exception.id) ? (
                        <UnstaffedOpeningNote text={t} />
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <ExceptionRowDelete id={exception.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <form
        ref={formRef}
        action={formAction}
        onReset={(event) => {
          if (!allowReset.current) event.preventDefault();
        }}
        className="flex max-w-2xl flex-col gap-4 border-t border-border pt-8"
      >
        <p className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
          {t('Nueva excepción', 'New exception')}
        </p>
        {isConfirmationRequest(error) ? (
          <ConfirmAffectedNotice message={error!} disabled={isPending} />
        ) : error ? (
          <ErrorState
            title={t('No pudimos guardar la excepción', 'We could not save the exception')}
            description={localizeAdminActionError(error, locale)}
          />
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label={t('Fecha', 'Date')} name="date" type="date" required />
          <Select label={t('Alcance', 'Scope')} name="professionalId" defaultValue="">
            <option value="">{t('Todo el negocio', 'Entire business')}</option>
            {professionals.map((professional) => (
              <option key={professional.id} value={professional.id}>
                {professional.name}
              </option>
            ))}
          </Select>
        </div>

        {/* The submitted value comes from this hidden input (React state),
            NOT from the visible checkbox, which deliberately has no `name`.
            Reason: `<form action={fn}>` schedules an automatic form reset
            before running the action, and for a CONTROLLED checkbox React
            pins `defaultChecked` at its mount value (true) and never
            updates it — so after a failed save the DOM checkbox flipped
            back to checked while React state stayed false. Resubmitting
            then sent `isClosed=on` and created a full-day closure for an
            admin who had asked for special hours. Sourcing the value from
            state makes the payload correct regardless of what the DOM
            checkbox momentarily shows. */}
        <input type="hidden" name="isClosed" value={isClosed ? 'on' : ''} />
        <Checkbox
          label={t('Día cerrado (feriado, vacaciones)', 'Closed day (holiday, vacation)')}
          checked={isClosed}
          onChange={(e) => setIsClosed(e.target.checked)}
        />

        {!isClosed ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label={t('Desde', 'From')} name="startsAt" type="time" />
            <Input label={t('Hasta', 'To')} name="endsAt" type="time" />
          </div>
        ) : null}

        <Textarea
          label={t('Motivo (opcional)', 'Reason (optional)')}
          name="reason"
          rows={2}
          maxLength={500}
        />

        <div className="flex justify-end">
          <Button variant="primary" disabled={isPending}>
            {isPending ? t('Guardando…', 'Saving…') : t('Agregar excepción', 'Add exception')}
          </Button>
        </div>
      </form>
    </div>
  );
}
