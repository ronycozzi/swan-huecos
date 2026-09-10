import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';

import { del, put } from '@vercel/blob';

export type SiteImageFolder = 'servicios' | 'profesionales';

const EXTENSION_PATTERN = '(?:jpg|png|webp)';
const LEGACY_IMAGE_PATTERN = new RegExp(
  `^/images/(servicios|profesionales)/[a-zA-Z0-9-]+\\.${EXTENSION_PATTERN}$`,
);
const LEGACY_UPLOAD_PATTERN = new RegExp(
  `^/images/(servicios|profesionales)/[0-9a-f-]{36}\\.${EXTENSION_PATTERN}$`,
  'i',
);
const BLOB_HOST_SUFFIX = '.public.blob.vercel-storage.com';

function parseManagedBlobUrl(value: string): { folder: SiteImageFolder } | null {
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      !url.hostname.endsWith(BLOB_HOST_SUFFIX) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return null;
    }

    const match = new RegExp(
      `^/swan/(servicios|profesionales)/[0-9a-f-]{36}\\.${EXTENSION_PATTERN}$`,
      'i',
    ).exec(url.pathname);
    return match ? { folder: match[1] as SiteImageFolder } : null;
  } catch {
    return null;
  }
}

/** Accepts current Blob URLs plus the bundled/local paths already stored in the database. */
export function isSiteImageReference(value: string, folder: SiteImageFolder): boolean {
  const legacyMatch = LEGACY_IMAGE_PATTERN.exec(value);
  if (legacyMatch) return legacyMatch[1] === folder;
  return parseManagedBlobUrl(value)?.folder === folder;
}

export async function storeSiteImage(
  folder: SiteImageFolder,
  file: File,
  extension: string,
): Promise<string> {
  const pathname = `swan/${folder}/${randomUUID()}.${extension}`;
  const blob = await put(pathname, file, {
    access: 'public',
    addRandomSuffix: false,
    contentType: file.type,
  });
  return blob.url;
}

/** Best-effort cleanup for replaced uploads; bundled editorial assets are never removed. */
export async function removeSiteImage(imageReference: string): Promise<boolean> {
  if (parseManagedBlobUrl(imageReference)) {
    await del(imageReference);
    return true;
  }

  const legacyMatch = LEGACY_UPLOAD_PATTERN.exec(imageReference);
  if (!legacyMatch) return false;

  const [, folder] = legacyMatch;
  const filename = path.basename(imageReference);
  await unlink(path.join(process.cwd(), 'public', 'images', folder, filename));
  return true;
}
