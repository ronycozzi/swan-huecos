'use server';

import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';

import { requireAdmin } from '@/lib/auth/require-admin';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_BYTES = 5 * 1024 * 1024;

export type UploadImageResult = { ok: true; path: string } | { ok: false; error: string };

/**
 * Writes to public/images/<folder> on the local filesystem. Works today
 * because the app runs on a persistent Node server — on a serverless
 * deploy target (Bloque 17) this would need object storage instead, since
 * the public/ directory isn't writable at runtime there. Flagged, not
 * hidden.
 */
export async function uploadImage(
  folder: 'servicios' | 'profesionales',
  formData: FormData,
): Promise<UploadImageResult> {
  await requireAdmin();

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: 'No se recibió ningún archivo.' };
  }

  const extension = ALLOWED_TYPES[file.type];
  if (!extension) {
    return { ok: false, error: 'Formato no soportado. Usá JPG, PNG o WEBP.' };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: 'La imagen no puede superar 5 MB.' };
  }

  const filename = `${randomUUID()}.${extension}`;
  const dir = path.join(process.cwd(), 'public', 'images', folder);
  await mkdir(dir, { recursive: true });

  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, filename), bytes);

  return { ok: true, path: `/images/${folder}/${filename}` };
}
