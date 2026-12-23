import { logAudit } from '@/lib/audit';
import { adminRoute, readBody } from '@/lib/gaps/http';
import { addToWaitlist } from '@/lib/gaps/mutations';
import { listWaitlist } from '@/lib/gaps/queries';
import { newWaitlistEntrySchema, waitlistFiltersSchema } from '@/lib/gaps/schema';

export function GET(request: Request) {
  return adminRoute(request, () => {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    return listWaitlist(waitlistFiltersSchema.parse(params));
  });
}

export function POST(request: Request) {
  return adminRoute(request, async (admin) => {
    const entry = await addToWaitlist(await readBody(request, newWaitlistEntrySchema));
    await logAudit(admin.id, 'waitlist.added', 'WaitlistEntry', entry.id);
    return entry;
  });
}
