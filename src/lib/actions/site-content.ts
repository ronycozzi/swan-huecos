'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import type { Prisma } from '@/generated/prisma/client';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { validateContentParagraphs, validatePublicContact } from '@/lib/validation/site-content';
import { revalidatePublicLanding } from '@/lib/revalidate-public';

// Estos campos se renderizan en la home pública. El cap sigue haciendo falta
// aunque la página ya no sea force-dynamic: acota el tamaño del HTML que se
// hornea y del payload RSC que viaja con él, y es la defensa contra un string
// sin límite inyectado por un POST fabricado. Generoso a propósito: el copy
// real de hero/footer/nosotros es mucho más corto, así que sólo frena abuso.
const MAX_FIELD = 2000;
const TOO_LONG = 'Alguno de los campos supera el largo máximo permitido.';

function anyTooLong(...values: string[]): boolean {
  return values.some((v) => v.length > MAX_FIELD);
}

function refresh() {
  revalidatePath('/admin/contenido');
  revalidatePublicLanding({ privacy: true });
}

async function saveSection(userId: string, key: string, value: Prisma.InputJsonObject) {
  await db.siteContent.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
  await logAudit(userId, 'site_content.updated', 'SiteContent', key);
  refresh();
}

export async function updateHeroContent(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const title = String(formData.get('title') ?? '').trim();
  const subtitle = String(formData.get('subtitle') ?? '').trim();
  const ctaPrimary = String(formData.get('ctaPrimary') ?? '').trim();
  const ctaSecondary = String(formData.get('ctaSecondary') ?? '').trim();

  if (!title || !subtitle || !ctaPrimary || !ctaSecondary) {
    return 'Completá todos los campos.';
  }
  if (anyTooLong(title, subtitle, ctaPrimary, ctaSecondary)) return TOO_LONG;

  await saveSection(user.id, 'hero', { title, subtitle, ctaPrimary, ctaSecondary });
  return undefined;
}

export async function updateNosotrosContent(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const eyebrow = String(formData.get('eyebrow') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const paragraphs = String(formData.get('paragraphs') ?? '')
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);

  if (!eyebrow || !title || paragraphs.length === 0) {
    return 'Completá el eyebrow, el título y al menos un párrafo.';
  }
  if (anyTooLong(eyebrow, title, ...paragraphs)) return TOO_LONG;
  const paragraphsError = validateContentParagraphs(paragraphs);
  if (paragraphsError) return paragraphsError;

  await saveSection(user.id, 'nosotros', { eyebrow, title, paragraphs });
  return undefined;
}

export async function updateProfesionalesContent(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const eyebrow = String(formData.get('eyebrow') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();

  if (!eyebrow || !title || !description) {
    return 'Completá todos los campos.';
  }
  if (anyTooLong(eyebrow, title, description)) return TOO_LONG;

  await saveSection(user.id, 'profesionales', { eyebrow, title, description });
  return undefined;
}

export async function updateFooterContent(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const user = await requireAdmin();

  const whatsapp = String(formData.get('whatsapp') ?? '').trim();
  const instagram = String(formData.get('instagram') ?? '').trim();
  const address = String(formData.get('address') ?? '').trim();
  const hours = String(formData.get('hours') ?? '').trim();
  const legalNote = String(formData.get('legalNote') ?? '').trim();

  // Instagram and the legal note are optional — not every salon has an
  // Instagram account, and the legal note is a free-form extra. Requiring
  // all five made this an all-or-nothing form: a salon with no Instagram
  // could not save its phone or address either.
  if (!whatsapp || !address || !hours) {
    return 'Completá el WhatsApp, la dirección y los horarios.';
  }
  if (anyTooLong(whatsapp, instagram, address, hours, legalNote)) return TOO_LONG;
  const contactError = validatePublicContact(whatsapp, instagram);
  if (contactError) return contactError;

  await saveSection(user.id, 'footer', { whatsapp, instagram, address, hours, legalNote });
  return undefined;
}
