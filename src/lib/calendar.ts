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
