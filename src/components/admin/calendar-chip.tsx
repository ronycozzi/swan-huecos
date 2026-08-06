import Link from 'next/link';

import { cn } from '@/lib/cn';
import { toneClasses } from '@/components/ui/status-indicator';
import { APPOINTMENT_STATUS_TONE } from '@/lib/appointment-status';

type AppointmentChipProps = {
  time: string;
  title: string;
  status: string;
  href: string;
};

export function AppointmentChip({ time, title, status, href }: AppointmentChipProps) {
  const tone = APPOINTMENT_STATUS_TONE[status] ?? 'neutral';
  return (
    <Link
      href={href}
      className={cn(
        'block truncate border px-1.5 py-0.5 text-left font-body text-[0.6875rem] leading-tight transition-opacity hover:opacity-80',
        toneClasses[tone],
      )}
    >
      <span className="font-semibold">{time}</span> {title}
    </Link>
  );
}
