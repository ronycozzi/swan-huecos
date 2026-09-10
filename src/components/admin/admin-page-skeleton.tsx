import { Skeleton } from '@/components/ui/skeleton';

/**
 * Generic route-level loading fallback for admin list/detail pages — every
 * `force-dynamic` admin route did a full server round-trip with nothing
 * shown but the previous page frozen in place (no `loading.tsx` anywhere
 * under the admin segment), so filtering the calendar or switching months
 * looked like the app had hung. Deliberately generic (title + a few rows)
 * rather than per-route, since it's only visible for the network round-trip
 * and doesn't need to mirror the exact final layout.
 */
export function AdminPageSkeleton() {
  return (
    <div>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="mt-3 h-4 w-72" />
      <div className="mt-8 flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    </div>
  );
}
