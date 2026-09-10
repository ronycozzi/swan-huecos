import { AdminPageSkeleton } from '@/components/admin/admin-page-skeleton';

/**
 * The dashboard was the only admin route without one, despite being the
 * heaviest (force-dynamic, six parallel queries with nested includes) and
 * the post-login landing page — so clicking the first nav item left the
 * previous page frozen with no feedback at all.
 */
export default function Loading() {
  return <AdminPageSkeleton />;
}
