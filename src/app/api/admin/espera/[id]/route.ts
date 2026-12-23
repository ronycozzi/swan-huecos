import { logAudit } from '@/lib/audit';
import { adminRoute } from '@/lib/gaps/http';
import { removeFromWaitlist } from '@/lib/gaps/mutations';

export function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return adminRoute(request, async (admin) => {
    const { id } = await params;
    await removeFromWaitlist(id);
    await logAudit(admin.id, 'waitlist.removed', 'WaitlistEntry', id);
    return { ok: true };
  });
}
