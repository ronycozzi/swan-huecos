import { adminRoute } from '@/lib/gaps/http';
import { listGaps } from '@/lib/gaps/queries';
import { gapFiltersSchema } from '@/lib/gaps/schema';

export function GET(request: Request) {
  return adminRoute(request, () => {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    return listGaps(gapFiltersSchema.parse(params));
  });
}
