import { logAudit } from '@/lib/audit';
import { adminRoute, readBody } from '@/lib/gaps/http';
import { assignGap } from '@/lib/gaps/mutations';
import { assignGapSchema } from '@/lib/gaps/schema';

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return adminRoute(request, async (admin) => {
    const { id } = await params;
    const { entryId } = await readBody(request, assignGapSchema);
    const assigned = await assignGap(id, entryId);
    await logAudit(admin.id, 'appointment.recovered', 'Appointment', assigned.appointmentId, {
      gapId: id,
    });
    return assigned;
  });
}
