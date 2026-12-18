import { dateBlockParts, eventTiming } from '../lib/calendar';
import type { AcademicEvent } from '../types/academic';
import { Badge } from './ui/primitives';

/** Prominent date block: big day number, month + year under it. */
export function EventDateBlock({ event }: { event: AcademicEvent }) {
  const start = dateBlockParts(event.startDate);
  const multiDay = event.startDate !== event.endDate;
  const end = multiDay ? dateBlockParts(event.endDate) : null;
  return (
    <span className="flex w-[4.5rem] shrink-0 flex-col items-center rounded-2xl bg-blue-700 px-2 py-2.5 text-center text-white shadow-md shadow-blue-700/25">
      <span className="text-2xl font-extrabold leading-none tabular-nums">{start.day}</span>
      <span className="mt-1 text-[11px] font-bold uppercase tracking-wider">
        {start.month} {start.year}
      </span>
      {end && (
        <span className="mt-1 border-t border-white/30 pt-1 text-[11px] font-semibold leading-tight">
          to {end.day} {end.month}
        </span>
      )}
    </span>
  );
}

/** "Today / Tomorrow / In X days / Closes in X days" badge from real dates. */
export function EventTimingBadge({
  event,
  todayIso,
}: {
  event: AcademicEvent;
  todayIso: string;
}) {
  const timing = eventTiming(event, todayIso);
  if (!timing) return null;
  return (
    <Badge variant={timing.urgent ? 'warning' : 'secondary'} className="px-3 py-1 text-[13px]">
      {timing.label}
    </Badge>
  );
}
