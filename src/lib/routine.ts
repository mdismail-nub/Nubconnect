import type { ClassSchedule, DayOfWeek } from '../types/academic';

export const ROUTINE_DAYS: DayOfWeek[] = [
  'SATURDAY',
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
];

export const ROUTINE_SLOTS = [
  { slotIndex: 1, startTime: '08:00', endTime: '09:20', timeLabel: '8:00 AM - 9:20 AM' },
  { slotIndex: 2, startTime: '09:30', endTime: '10:50', timeLabel: '9:30 AM - 10:50 AM' },
  { slotIndex: 3, startTime: '11:00', endTime: '12:20', timeLabel: '11:00 AM - 12:20 PM' },
  { slotIndex: 4, startTime: '13:00', endTime: '14:20', timeLabel: '1:00 PM - 2:20 PM' },
  { slotIndex: 5, startTime: '14:30', endTime: '15:50', timeLabel: '2:30 PM - 3:50 PM' },
  { slotIndex: 6, startTime: '16:00', endTime: '17:20', timeLabel: '4:00 PM - 5:20 PM' },
] as const;

export function sortSectionLabels(labels: string[]): string[] {
  return [...labels].sort((a, b) => {
    const matchA = /^(\d+)([A-Za-z]*)$/.exec(a);
    const matchB = /^(\d+)([A-Za-z]*)$/.exec(b);
    if (matchA && matchB) {
      const numDiff = Number(matchA[1]) - Number(matchB[1]);
      if (numDiff !== 0) return numDiff;
      return matchA[2].localeCompare(matchB[2]);
    }
    return a.localeCompare(b);
  });
}

export function filterSchedules(
  schedules: ClassSchedule[],
  filters: {
    departmentId?: string;
    semesterId?: string;
    sectionLabel?: string;
    includeUnpublished?: boolean;
  },
): ClassSchedule[] {
  return schedules.filter((item) => {
    if (!filters.includeUnpublished && (!item.isPublished || item.verificationStatus !== 'verified')) {
      return false;
    }
    if (filters.departmentId && item.departmentId !== filters.departmentId) return false;
    if (filters.semesterId && item.semesterId !== filters.semesterId) return false;
    if (filters.sectionLabel && item.sectionLabel !== filters.sectionLabel) return false;
    return true;
  });
}

export function getDailyRoutineChronological(
  schedules: ClassSchedule[],
  dayOfWeek: DayOfWeek,
): ClassSchedule[] {
  return schedules
    .filter((item) => item.dayOfWeek === dayOfWeek)
    .sort((a, b) => a.slotIndex - b.slotIndex || a.roomNumber.localeCompare(b.roomNumber));
}
