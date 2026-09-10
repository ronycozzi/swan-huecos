'use client';

import { Button } from '@/components/ui/button';
import { buildWhatsAppLink } from '@/lib/whatsapp';
import { siteContent } from '@/lib/data/site-content';
import { isErasedClient } from '@/lib/client-erasure';
import { useLocale } from '@/components/i18n/locale-provider';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export type ClientContact = {
  phone: string;
  clientFirstName: string;
  serviceName: string;
  dateTimeLabel: string;
};

/**
 * El único canal real hacia la clienta.
 *
 * No hay proveedor de WhatsApp conectado y las filas `channel: 'whatsapp'`
 * que escribe `logNotification` quedan en `pending` a propósito, así que
 * confirmar o cancelar desde el panel NO le avisa nada a nadie. Este botón es
 * lo único que cierra ese circuito, y estaba sólo en las filas activas: al
 * cancelar, el turno salía de pending/confirmed, la fila entera de acciones
 * desaparecía, y con ella el atajo para avisarle — justo en el momento en que
 * más falta hace.
 */
export function ClientWhatsAppButton({
  contact,
  intent = 'general',
  size = 'sm',
}: {
  contact: ClientContact;
  intent?: 'general' | 'cancelled';
  size?: 'sm' | 'md';
}) {
  const { text: t } = getAdminMessages(useLocale());
  // Sin canal al que escribirle: los datos de esta persona fueron borrados a
  // pedido, y un `wa.me/borrado:...` sería un enlace roto que además sugiere
  // que todavía hay a quién contactar.
  if (isErasedClient(contact.phone)) return null;

  const message =
    intent === 'cancelled'
      ? t(
          `¡Hola ${contact.clientFirstName}! Te escribimos de ${siteContent.brand.name}: tuvimos que cancelar tu turno de ${contact.serviceName} del ${contact.dateTimeLabel}. Escribinos y buscamos otro horario.`,
          `Hello ${contact.clientFirstName}! We are writing from ${siteContent.brand.name}: we had to cancel your ${contact.serviceName} appointment on ${contact.dateTimeLabel}. Message us and we will find another time.`,
        )
      : t(
          `¡Hola ${contact.clientFirstName}! Te escribimos de ${siteContent.brand.name} por tu turno de ${contact.serviceName} el ${contact.dateTimeLabel}.`,
          `Hello ${contact.clientFirstName}! We are writing from ${siteContent.brand.name} about your ${contact.serviceName} appointment on ${contact.dateTimeLabel}.`,
        );

  return (
    <Button
      href={buildWhatsAppLink(contact.phone, message)}
      target="_blank"
      rel="noopener noreferrer"
      variant="secondary"
      size={size}
      tone={intent === 'cancelled' ? 'warning' : undefined}
    >
      {intent === 'cancelled' ? t('Avisarle por WhatsApp', 'Notify via WhatsApp') : 'WhatsApp'}
    </Button>
  );
}
