'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import type { Prisma } from '@/generated/prisma/client';
import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';

function refresh() {
  revalidatePath('/admin/contenido');
  revalidatePath('/');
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

  if (!whatsapp || !instagram || !address || !hours || !legalNote) {
    return 'Completá todos los campos.';
  }

  await saveSection(user.id, 'footer', { whatsapp, instagram, address, hours, legalNote });
  return undefined;
}
