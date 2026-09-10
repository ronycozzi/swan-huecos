import { db } from '@/lib/db';
import { siteContent } from '@/lib/data/site-content';

import { renderNotification } from './templates';
import { resolveTransport, staffInbox } from './transport';
import { NOTIFICATION_STATUS, STALE_CLAIM_MS } from './index';

const BATCH_SIZE = 25;

/** Channels an email transport can actually deliver. See the query below. */
const DELIVERABLE_CHANNELS = ['staff', 'email'];

export type DispatchResult = {
  /** Rows a transport accepted. */
  sent: number;
  /** Rows a transport rejected — visible in the panel, needs a human. */
  failed: number;
  /** Rows left alone because nothing can deliver them yet. Not an error. */
  skipped: number;
};

const EMPTY: DispatchResult = { sent: 0, failed: 0, skipped: 0 };

/** Cheap sanity check — enough to avoid handing an obviously-bad address to the provider. */
function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * Delivers pending notifications.
 *
 * Called fire-and-forget after a booking commits, and on demand from the
 * panel. Deliberately not a background job: this deployment target runs no
 * scheduler (same reasoning as the opportunistic hold cleanup in
 * actions/hold.ts), so the work happens on the request that created it and
 * on any later request that retries.
 *
 * Never throws. Every caller runs it after its own write has already
 * committed, so a delivery problem must not turn a successful booking into
 * an error screen — the same rule `logAudit` and `logNotification` follow.
 * Failures are recorded on the row and surfaced in the panel instead.
 */
export async function dispatchPendingNotifications(options?: {
  retryFailed?: boolean;
}): Promise<DispatchResult> {
  const transport = resolveTransport();
  // Without a provider there is nothing to do and nothing to report as
  // broken: the rows stay pending and the panel shows them. Returning early
  // also keeps this a no-op on every booking in an unconfigured install,
  // rather than a pointless DB read per request.
  if (!transport) return EMPTY;

  const inbox = staffInbox();
  const brandName = siteContent.brand.name;
  const result: DispatchResult = { sent: 0, failed: 0, skipped: 0 };

  let rows;
  try {
    rows = await db.notification.findMany({
      // Filtered by channel IN THE QUERY, not skipped after fetching.
      //
      // 'whatsapp' rows are client-facing and there is no WhatsApp provider,
      // so they stay pending forever — correctly, an absent integration is
      // not a delivery failure. But fetching the 25 oldest pending rows of
      // ANY channel and then skipping them meant those permanent leftovers
      // filled the batch: after roughly 25 client bookings the whole window
      // was undeliverable whatsapp rows, and staff alerts stopped being
      // sent entirely. The salon would have configured email, seen it work,
      // and then silently lost it a few weeks in.
      where: {
        channel: { in: DELIVERABLE_CHANNELS },
        OR: [
          { status: NOTIFICATION_STATUS.pending },
          ...(options?.retryFailed ? [{ status: NOTIFICATION_STATUS.failed }] : []),
          { status: NOTIFICATION_STATUS.processing, attemptedAt: { lt: new Date(Date.now() - STALE_CLAIM_MS) } },
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: BATCH_SIZE,
    });
  } catch (error) {
    console.error('[notifications] no se pudieron leer las pendientes', error);
    return EMPTY;
  }

  for (const row of rows) {
    const destination = row.channel === 'staff' ? (inbox ?? row.to) : row.to;
    if (!looksLikeEmail(destination)) {
      // A staff row with no NOTIFY_EMAIL_TO configured lands here ('panel'
      // is not an address). Stays pending so the dashboard keeps showing
      // it, which is the whole point of that block.
      result.skipped += 1;
      continue;
    }

    // Claim atomically. Several bookings can finish at once (and Vercel can
    // run them on different instances), so fetching a pending row is not
    // enough to prove this worker owns its delivery.
    let claimed;
    try {
      claimed = await db.notification.updateMany({
        where: {
          id: row.id,
          OR: [
            { status: NOTIFICATION_STATUS.pending },
            ...(options?.retryFailed ? [{ status: NOTIFICATION_STATUS.failed }] : []),
            { status: NOTIFICATION_STATUS.processing, attemptedAt: { lt: new Date(Date.now() - STALE_CLAIM_MS) } },
          ],
        },
        data: { status: NOTIFICATION_STATUS.processing, attemptedAt: new Date(), lastError: null },
      });
    } catch (error) {
      // One transient DB failure must not reject this fire-and-forget job or
      // prevent the remaining independent notifications from being tried.
      result.failed += 1;
      console.error('[notifications] no se pudo reclamar la pendiente', { id: row.id }, error);
      continue;
    }
    if (claimed.count === 0) continue;

    const message = renderNotification(row.template, row.payload, brandName);

    try {
      await transport.send({ to: destination, subject: message.subject, text: message.text });
      await db.notification.update({
        where: { id: row.id },
        // Guarded by id only — this runs single-threaded per request and a
        // duplicate send is far less harmful than a lost one.
        data: { status: NOTIFICATION_STATUS.sent, sentAt: new Date(), lastError: null },
      });
      result.sent += 1;
    } catch (error) {
      result.failed += 1;
      console.error('[notifications] fallo el envío', { id: row.id, to: destination }, error);
      await db.notification
        .update({
          where: { id: row.id },
          data: { status: NOTIFICATION_STATUS.failed, lastError: String(error).slice(0, 1000) },
        })
        .catch(() => {
          // If even the status write fails the row stays pending, which
          // means the next dispatch retries it. That is the safe direction.
        });
    }
  }

  return result;
}
