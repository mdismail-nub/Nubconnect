import type { ClassSchedule, DayOfWeek } from '../types/academic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function isValidDateString(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidTimeString(timeStr: string): boolean {
  return TIME_RE.test(timeStr.trim());
}

export function timeToMinutes(timeStr: string): number {
  const match = TIME_RE.exec(timeStr.trim());
  if (!match) {
    throw new Error(`Invalid time format: "${timeStr}". Expected HH:MM (24-hour).`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(timeStr: string): string {
  const mins = timeToMinutes(timeStr);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function validateTimeRange(startTime: string, endTime: string): { valid: boolean; error?: string; startMinutes?: number; endMinutes?: number } {
  if (!isValidTimeString(startTime) || !isValidTimeString(endTime)) {
    return { valid: false, error: 'Start and end times must be in valid HH:MM format.' };
  }
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  if (endMinutes <= startMinutes) {
    return { valid: false, error: 'End time must be after start time.' };
  }
  return { valid: true, startMinutes, endMinutes };
}

export function isPastDate(dateStr: string, todayStr: string): boolean {
  if (!isValidDateString(dateStr) || !isValidDateString(todayStr)) return true;
  return dateStr < todayStr;
}

export function isDateTimeInPast(dateStr: string, startTime: string, now: Date = new Date()): boolean {
  if (!isValidDateString(dateStr) || !isValidTimeString(startTime)) return true;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  const target = new Date(y, m - 1, d, hh, mm, 0, 0);
  return target.getTime() < now.getTime();
}

export function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function getDayOfWeekFromDate(dateStr: string): DayOfWeek | 'FRIDAY' | null {
  if (!isValidDateString(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const map: Record<number, DayOfWeek | 'FRIDAY'> = {
    0: 'SUNDAY',
    1: 'MONDAY',
    2: 'TUESDAY',
    3: 'WEDNESDAY',
    4: 'THURSDAY',
    5: 'FRIDAY',
    6: 'SATURDAY',
  };
  return map[day] ?? null;
}

export function detectScheduleConflict(
  candidate: Pick<ClassSchedule, 'id' | 'semesterId' | 'dayOfWeek' | 'slotIndex' | 'roomId' | 'sectionLabel' | 'facultyInitials'>,
  existingSchedules: ClassSchedule[],
): string | null {
  for (const item of existingSchedules) {
    if (item.id === candidate.id) continue;
    if (item.semesterId !== candidate.semesterId) continue;
    if (item.dayOfWeek !== candidate.dayOfWeek || item.slotIndex !== candidate.slotIndex) continue;

    if (item.roomId === candidate.roomId) {
      return `Room ${item.roomNumber} is already booked on ${item.dayOfWeek} slot ${item.slotIndex} (${item.courseCode} ${item.sectionLabel}).`;
    }
    if (candidate.sectionLabel && item.sectionLabel === candidate.sectionLabel) {
      return `Section ${item.sectionLabel} already has ${item.courseCode} at ${item.dayOfWeek} slot ${item.slotIndex}.`;
    }
    if (
      candidate.facultyInitials &&
      candidate.facultyInitials !== 'TBA' &&
      item.facultyInitials === candidate.facultyInitials
    ) {
      return `Faculty ${item.facultyInitials} already teaches ${item.courseCode} (${item.sectionLabel}) at ${item.dayOfWeek} slot ${item.slotIndex}.`;
    }
  }
  return null;
}

export function sanitizeCourseCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase().trim();
}
