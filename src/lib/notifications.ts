import { db } from '@/lib/db';
import type { Prisma } from '@/generated/prisma/client';

export type NotificationTemplate =
  | 'appointment_confirmed'
  | 'appointment_pending'
  | 'appointment_cancelled_by_client'
  | 'appointment_cancelled_by_staff';

type LogNotificationInput = {
  to: string;
  template: NotificationTemplate;
  payload: Prisma.InputJsonObject;
};

/**
 * Records the intent to notify a client. There's no WhatsApp Business API
 * (or SMS/email) provider connected yet — see WHATSAPP_NUMBER in
 * .env.example — so this logs what would be sent instead of sending it.
 * `status` stays 'pending' honestly rather than claiming 'sent'. Swap the
 * body of this function for a real provider call once credentials exist;
 * every call site already funnels through here so there's a single place
 * to change.
 */
export async function logNotification({ to, template, payload }: LogNotificationInput): Promise<void> {
  try {
    await db.notification.create({
      data: { channel: 'whatsapp', to, template, payload, status: 'pending' },
    });
  } catch {
    // Best-effort logging — never let a notification-record failure break
    // the booking/cancellation flow that triggered it.
  }
}
