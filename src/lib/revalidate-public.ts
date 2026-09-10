import 'server-only';

import { revalidatePath } from 'next/cache';

/**
 * Public routes whose cached representation depends on editable catalog or
 * site-content data. Keeping this in one place prevents an admin save from
 * refreshing the landing while leaving its sitemap/legally required footer
 * stale for a day.
 */
export function revalidatePublicLanding(options: { privacy?: boolean } = {}): void {
  revalidatePath('/');
  revalidatePath('/en');
  revalidatePath('/sitemap.xml');
  if (options.privacy) {
    revalidatePath('/privacidad');
    revalidatePath('/en/privacidad');
  }
}
