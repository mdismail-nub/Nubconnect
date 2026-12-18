import type { AcademicEvent, EventCategory } from '../types/academic';

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  registration: 'Registration',
  examination: 'Examination',
  holiday: 'Holiday',
  deadline: 'Deadline',
  academic_activity: 'Academic Activity',
};

export function filterAcademicEvents(
  events: AcademicEvent[],
  options: {
    category?: EventCategory | 'all';
    search?: string;
    includeUnverified?: boolean;
  },
): AcademicEvent[] {
  const q = (options.search ?? '').trim().toLowerCase();
  return events
    .filter((ev) => {
      if (!options.includeUnverified && (!ev.isPublished || ev.verificationStatus !== 'verified')) {
        return false;
      }
      if (options.category && options.category !== 'all' && ev.category !== options.category) {
        return false;
      }
      if (q) {
        const hay = `${ev.title} ${ev.dateDisplay} ${ev.description ?? ''} ${ev.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title));
}

export function getUpcomingEvents(
  events: AcademicEvent[],
  fromDate: string,
  limitCount = 6,
): AcademicEvent[] {
  return filterAcademicEvents(events, { includeUnverified: false })
    .filter((ev) => ev.endDate >= fromDate)
    .slice(0, limitCount);
}

export function getEventsForMonth(
  events: AcademicEvent[],
  year: number,
  monthIndexZeroBased: number,
): AcademicEvent[] {
  const monthStart = `${year}-${String(monthIndexZeroBased + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, monthIndexZeroBased + 1, 0).getDate();
  const monthEnd = `${year}-${String(monthIndexZeroBased + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return events.filter((ev) => ev.startDate <= monthEnd && ev.endDate >= monthStart);
}

export function buildMonthCalendarGrid(year: number, monthIndexZeroBased: number): Array<string | null> {
  const firstDayOfWeek = new Date(Date.UTC(year, monthIndexZeroBased, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndexZeroBased + 1, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(
      `${year}-${String(monthIndexZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    );
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function findConflictingCalendarEvents(events: AcademicEvent[]): AcademicEvent[] {
  return events.filter((ev) => ev.hasConflict || ev.verificationStatus === 'conflict_pending');
}

const DAY_MS = 24 * 60 * 60 * 1000;

function isoToUtcMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

/** Whole days from todayIso to isoDate (negative when in the past). */
export function daysUntil(isoDate: string, todayIso: string): number {
  return Math.round((isoToUtcMs(isoDate) - isoToUtcMs(todayIso)) / DAY_MS);
}

export interface EventTiming {
  label: string;
  /** True when the date deserves emphasis (today/tomorrow/within two weeks, or closing soon). */
  urgent: boolean;
}

/**
 * Plain-language timing for an event, derived only from its real dates.
 * Multi-day registration/deadline windows emphasize the closing (end) date.
 */
export function eventTiming(ev: AcademicEvent, todayIso: string): EventTiming | null {
  const startIn = daysUntil(ev.startDate, todayIso);
  const endIn = daysUntil(ev.endDate, todayIso);
  if (endIn < 0) return null;
  const closes = ev.category === 'deadline' || ev.category === 'registration';
  if (startIn <= 0) {
    // Ongoing.
    if (endIn === 0) return { label: closes ? 'Closes today' : 'Ends today', urgent: true };
    if (endIn === 1) return { label: closes ? 'Closes tomorrow' : 'Ends tomorrow', urgent: true };
    if (ev.startDate !== ev.endDate) {
      return {
        label: closes ? `Closes in ${endIn} days` : `Ends in ${endIn} days`,
        urgent: endIn <= 14,
      };
    }
    return { label: 'Today', urgent: true };
  }
  if (startIn === 1) return { label: 'Tomorrow', urgent: true };
  return { label: `In ${startIn} days`, urgent: startIn <= 14 };
}

/** Short parts for a date block, e.g. { day: '21', month: 'Dec', year: '2026' }. */
export function dateBlockParts(iso: string): { day: string; month: string; year: string } {
  const [y, m, d] = iso.split('-').map(Number);
  const month = new Date(Date.UTC(y, (m ?? 1) - 1, 1)).toLocaleString('en', {
    month: 'short',
    timeZone: 'UTC',
  });
  return { day: String(d ?? ''), month, year: String(y ?? '') };
}
