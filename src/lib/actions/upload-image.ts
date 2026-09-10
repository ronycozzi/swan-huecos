'use server';

import { requireAdmin } from '@/lib/auth/require-admin';
import { logAudit } from '@/lib/audit';
import { storeSiteImage, type SiteImageFolder } from '@/lib/storage/site-images';
import {
  hasSafeImageDimensions,
  hasValidImageSignature,
  readImageDimensions,
} from '@/lib/validation/image-file';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_FOLDERS = new Set<SiteImageFolder>(['servicios', 'profesionales']);

export type UploadImageResult = { ok: true; path: string } | { ok: false; error: string };

/** Stores admin uploads in durable public object storage. */
export async function uploadImage(
  folder: SiteImageFolder,
  formData: FormData,
): Promise<UploadImageResult> {
  const user = await requireAdmin();

  if (!ALLOWED_FOLDERS.has(folder)) {
    return { ok: false, error: 'Destino inválido.' };
  }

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
  if (!(await hasValidImageSignature(file, file.type))) {
    return { ok: false, error: 'El archivo no coincide con un JPG, PNG o WEBP válido.' };
  }
  const dimensions = await readImageDimensions(file, file.type);
  if (!dimensions) {
    return { ok: false, error: 'La imagen está dañada o incompleta.' };
  }
  if (!hasSafeImageDimensions(dimensions)) {
    return {
      ok: false,
      error: 'La imagen tiene dimensiones demasiado grandes. Usá una de hasta 12.000 px y 50 megapíxeles.',
    };
  }

  let storedPath: string;
  try {
    storedPath = await storeSiteImage(folder, file, extension);
  } catch {
    return {
      ok: false,
      error: 'No se pudo guardar la imagen. Esperá un momento y volvé a intentarlo.',
    };
  }

  await logAudit(user.id, 'image.uploaded', 'SiteImage', storedPath, { folder });
  return { ok: true, path: storedPath };
}
