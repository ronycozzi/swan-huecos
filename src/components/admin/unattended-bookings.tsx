'use client';

import { useTransition } from 'react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useLocale } from '@/components/i18n/locale-provider';
import {
  acknowledgeStaffNotifications,
  retryNotificationDispatch,
} from '@/lib/actions/admin-notifications';
import { BUSINESS_TIME_ZONE } from '@/lib/business-time';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export type UnattendedBooking = {
  id: string;
  createdAt: string;
  failed: boolean;
  clientName: string | null;
  clientPhone: string | null;
  serviceName: string | null;
  when: string | null;
};

/**
 * The salon's safety net when no email provider is configured — and the
 * backstop when one is and it fails.
 *
 * Deliberately not the "Reservas nuevas hoy" counter that already existed:
 * that one resets at midnight, so a turno booked at 23:50 was forgotten ten
 * minutes later without anyone ever seeing it. These rows stay until
 * somebody dismisses them.
 */
export function UnattendedBookings({
  bookings,
  total,
  transportConfigured,
}: {
  bookings: UnattendedBooking[];
  total: number;
  transportConfigured: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const showToast = useToast();
  const locale = useLocale();
  const { text: t, dateLocale } = getAdminMessages(locale);
  const createdFormatter = new Intl.DateTimeFormat(dateLocale, {
    timeZone: BUSINESS_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  if (bookings.length === 0) return null;

  const anyFailed = bookings.some((b) => b.failed);
  // The query caps the list; the count is of everything outstanding. Saying
  // "22 reservas sin ver" over a list of 20 with no hint of the difference
  // is how two bookings disappear without anyone noticing.
  const hidden = Math.max(0, total - bookings.length);

  function run(action: () => Promise<void>, message: string) {
    startTransition(async () => {
      try {
        await action();
        showToast({ tone: 'success', message });
      } catch {
        showToast({
          tone: 'danger',
          message: t(
            'No pudimos completar la acción. Probá de nuevo.',
            'We could not complete the action. Try again.',
          ),
        });
      }
    });
  }

  /**
   * El reintento se informa por lo que pasó, no por no haber explotado.
   *
   * Un envío rechazado por el proveedor no lanza: se registra en la fila y se
   * cuenta en `failed`. Sin mirar ese número, el botón daba verde siempre.
   */
  function runRetry() {
    startTransition(async () => {
      try {
        const { sent, failed, skipped } = await retryNotificationDispatch();
        if (failed > 0) {
          showToast({
            tone: 'danger',
            message:
              sent > 0
                ? t(
                    `Salieron ${sent}, fallaron ${failed}. Mirá el motivo en Publicación.`,
                    `${sent} were sent and ${failed} failed. Check Publishing for the reason.`,
                  )
                : t(
                    `No salió ninguno: fallaron ${failed}. Mirá el motivo en Publicación.`,
                    `None were sent: ${failed} failed. Check Publishing for the reason.`,
                  ),
          });
          return;
        }
        if (sent === 0) {
          showToast({
            tone: 'warning',
            message:
              skipped > 0
                ? t(
                    'No hay a qué casilla mandarlos todavía — falta configurar el destinatario.',
                    'There is no inbox to send them to yet — configure the recipient first.',
                  )
                : t(
                    'No había avisos pendientes para reenviar.',
                    'There were no pending notifications to resend.',
                  ),
          });
          return;
        }
        showToast({
          tone: 'success',
          message:
            sent === 1
              ? t('Se envió 1 aviso.', '1 notification was sent.')
              : t(`Se enviaron ${sent} avisos.`, `${sent} notifications were sent.`),
        });
      } catch {
        showToast({
          tone: 'danger',
          message: t(
            'No pudimos completar la acción. Probá de nuevo.',
            'We could not complete the action. Try again.',
          ),
        });
      }
    });
  }

  return (
    <section
      aria-labelledby="reservas-sin-ver"
      className="border border-champagne-dark/40 bg-champagne-soft"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-champagne-dark/25 px-5 py-4">
        <div>
          <h2
            id="reservas-sin-ver"
            className="font-body text-sm font-semibold uppercase tracking-[0.08em] text-text-primary"
          >
            {total === 1
              ? t('1 reserva sin ver', '1 unseen booking')
              : t(`${total} reservas sin ver`, `${total} unseen bookings`)}
          </h2>
          <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-text-secondary">
            {anyFailed
              ? t(
                  'Algunos avisos no se pudieron enviar. Contactá a estas personas por tu cuenta.',
                  'Some notifications could not be sent. Contact these clients yourself.',
                )
              : transportConfigured
                ? t(
                    'Todavía no salió el aviso por mail. Revisalas y confirmá que estén agendadas.',
                    'The email notification has not gone out yet. Review them and confirm they are on the schedule.',
                  )
                : t(
                    'No hay envío de avisos configurado, así que este panel es el único lugar donde aparecen. Revisalas antes de cerrar.',
                    'No notification delivery is configured, so this panel is the only place they appear. Review them before closing.',
                  )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {transportConfigured ? (
            <Button variant="secondary" size="sm" disabled={isPending} onClick={runRetry}>
              {t('Reintentar envío', 'Retry delivery')}
            </Button>
          ) : null}
          <Button
            variant="primary"
            size="sm"
            disabled={isPending}
            // Only the rows on screen. See the action's own note: an
            // unfiltered dismiss discarded bookings the operator never saw.
            onClick={() =>
              run(
                () => acknowledgeStaffNotifications(bookings.map((b) => b.id)),
                hidden > 0
                  ? t(
                      `Marcadas ${bookings.length}. Quedan ${hidden} sin ver.`,
                      `${bookings.length} marked. ${hidden} remain unseen.`,
                    )
                  : t('Marcadas como vistas.', 'Marked as seen.'),
              )
            }
          >
            {isPending
              ? t('Guardando…', 'Saving…')
              : hidden > 0
                ? t(`Marcar estas ${bookings.length}`, `Mark these ${bookings.length}`)
                : t('Marcar como vistas', 'Mark as seen')}
          </Button>
        </div>
      </div>

      {/* No "·" separators between the fields. They were hardcoded as
          prefixes, which only reads correctly while everything stays on one
          line — at 375px every row wrapped and each fragment started with a
          dangling middot: "· Masaje descontracturante". Spacing carries the
          separation on its own. */}
      <ul className="divide-y divide-champagne-dark/20">
        {bookings.map((booking) => (
          <li key={booking.id} className="px-5 py-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-medium text-text-primary">
                {booking.clientName ?? t('Sin nombre', 'No name')}
              </span>
              {booking.when ? (
                <span className="font-mono text-[0.8125rem] tabular-nums text-champagne-dark">
                  {booking.when}
                </span>
              ) : null}
              {booking.failed ? (
                <Badge tone="danger">{t('Envío fallido', 'Delivery failed')}</Badge>
              ) : null}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-text-secondary">
              {booking.serviceName ? <span>{booking.serviceName}</span> : null}
              {booking.clientPhone ? (
                <a
                  href={`tel:${booking.clientPhone.replace(/[^\d+]/g, '')}`}
                  // -my-1/py-1 gives it a 24px+ hit area without changing the
                  // row's rhythm. It was 20px tall, under WCAG 2.5.8 — and
                  // it is the primary "call the client" action on the block
                  // the copy calls the only delivery channel.
                  className="-my-1 py-1 font-mono underline underline-offset-2 hover:text-text-primary"
                >
                  {booking.clientPhone}
                </a>
              ) : null}
              <span className="font-mono text-[0.6875rem] tabular-nums text-text-secondary/70">
                {createdFormatter.format(new Date(booking.createdAt))}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {hidden > 0 ? (
        <p className="border-t border-champagne-dark/25 px-5 py-3 text-sm text-text-secondary">
          {t(`Y ${hidden} más sin ver.`, `And ${hidden} more unseen.`)}{' '}
          <Link
            href="/admin/reservas"
            className="underline underline-offset-4 hover:text-text-primary"
          >
            {t('Verlas todas en Reservas', 'View all in Appointments')}
          </Link>
          .
        </p>
      ) : null}
    </section>
  );
}
