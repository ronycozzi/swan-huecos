import { buildInstagramUrl } from '@/lib/instagram';
import { isContactablePhone } from '@/lib/whatsapp';
import { isValidPhone } from '@/lib/validation/contact';

export const MAX_CONTENT_PARAGRAPHS = 12;
export const MAX_CONTENT_PARAGRAPHS_TOTAL = 12_000;

export function validateContentParagraphs(paragraphs: string[]): string | null {
  if (
    paragraphs.length > MAX_CONTENT_PARAGRAPHS ||
    paragraphs.reduce((total, paragraph) => total + paragraph.length, 0) >
      MAX_CONTENT_PARAGRAPHS_TOTAL
  ) {
    return `Cargá hasta ${MAX_CONTENT_PARAGRAPHS} párrafos y ${MAX_CONTENT_PARAGRAPHS_TOTAL} caracteres en total.`;
  }
  return null;
}

/**
 * Validates the footer's public contact fields.
 *
 * Instagram is OPTIONAL, and empty is a valid answer. It used to be
 * required, which made the form all-or-nothing: a salon without an Instagram
 * account could not save its phone number or its address either, because the
 * Instagram check failed and nothing was written. That is the very first
 * thing an owner does after logging in, and it was a dead end — while
 * /admin/publicacion described the same field as "Opcional". Two screens
 * disagreeing about the same field, with the stricter one winning silently.
 *
 * A value that is PRESENT still has to be usable: half a handle produces a
 * dead link in the footer, which is worse than no link at all.
 */
export function validatePublicContact(whatsapp: string, instagram: string): string | null {
  if (!isValidPhone(whatsapp) || !isContactablePhone(whatsapp)) {
    return 'Ingresá un número de WhatsApp válido, con código de área.';
  }
  if (instagram.trim() && !buildInstagramUrl(instagram)) {
    return 'Ingresá un usuario o enlace válido de Instagram, o dejá el campo vacío.';
  }
  return null;
}
