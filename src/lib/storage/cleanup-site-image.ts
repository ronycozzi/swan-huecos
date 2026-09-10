import 'server-only';

import { logAudit } from '@/lib/audit';
import { removeSiteImage } from '@/lib/storage/site-images';

/**
 * Internal cleanup used only after an authenticated catalog update.
 * Kept outside a `use server` module so it is not compiled into an
 * independently callable destructive Server Action.
 */
export async function cleanupReplacedSiteImage(
  userId: string,
  imagePath: string | null | undefined,
): Promise<void> {
  if (!imagePath) return;

  try {
    const removed = await removeSiteImage(imagePath);
    if (!removed) return;
    await logAudit(userId, 'image.deleted', 'SiteImage', imagePath);
  } catch {
    // Cleanup is best-effort and must not invalidate the database save that
    // already replaced the reference.
  }
}
