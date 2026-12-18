import type { ClassSchedule, Course, DayOfWeek, SelectedCourse } from '../types/academic';
import { ROUTINE_DAYS } from './routine';
import { intervalsOverlap, timeToMinutes } from './validation';

/** Normalize a course code for matching ("CSE 2319" -> "CSE2319"). */
export function normalizeCourseCode(code: string): string {
  return code.replace(/\s+/g, '').toUpperCase();
}

/**
 * Section labels encode the study semester + letter, e.g. "6B" is semester 6,
 * section B and "10H" is semester 10, section H. Returns null when a label
 * does not follow that pattern.
 */
export function parseSectionLabel(label: string): { semester: number; letter: string } | null {
  const match = /^(\d+)([A-Za-z]+)$/.exec(label.trim());
  if (!match) return null;
  return { semester: Number(match[1]), letter: match[2].toUpperCase() };
}

/** Ordinal label for a study-semester number: 1 -> "1st", 6 -> "6th". */
export function semesterOrdinal(semester: number): string {
  const mod100 = semester % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${semester}th`;
  switch (semester % 10) {
    case 1: return `${semester}st`;
    case 2: return `${semester}nd`;
    case 3: return `${semester}rd`;
    default: return `${semester}th`;
  }
}

/** Sort key for study-semester labels ("1st" < "2nd" < ... < "Special"). */
export function semesterLabelOrder(label: string | undefined): number {
  if (!label) return 999;
  const match = /^(\d+)/.exec(label);
  if (match) return Number(match[1]);
  return 900;
}

export interface CourseSectionOption {
  sectionLabel: string;
  /** Published class entries for this course in this section. */
  entries: ClassSchedule[];
}

/**
 * Published, verified schedule entries for a course code, grouped by the
 * section they are taught in. Only entries that are actually published are
 * returned — nothing is inferred.
 */
export function sectionsForCourse(
  schedules: ClassSchedule[],
  courseCode: string,
): CourseSectionOption[] {
  const target = normalizeCourseCode(courseCode);
  const bySection = new Map<string, ClassSchedule[]>();
  for (const entry of schedules) {
    if (!entry.isPublished || entry.verificationStatus !== 'verified') continue;
    if (normalizeCourseCode(entry.courseCode) !== target) continue;
    const list = bySection.get(entry.sectionLabel) ?? [];
    list.push(entry);
    bySection.set(entry.sectionLabel, list);
  }
  return [...bySection.entries()]
    .map(([sectionLabel, entries]) => ({
      sectionLabel,
      entries: entries.sort(
        (a, b) =>
          ROUTINE_DAYS.indexOf(a.dayOfWeek) - ROUTINE_DAYS.indexOf(b.dayOfWeek) ||
          a.slotIndex - b.slotIndex,
      ),
    }))
    .sort((a, b) => a.sectionLabel.localeCompare(b.sectionLabel, undefined, { numeric: true }));
}

export interface PersonalRoutineEntry {
  schedule: ClassSchedule;
  selection: SelectedCourse;
}

export interface ScheduleConflict {
  dayOfWeek: DayOfWeek;
  a: PersonalRoutineEntry;
  b: PersonalRoutineEntry;
  overlapLabel: string;
}

export interface PersonalRoutine {
  entries: PersonalRoutineEntry[];
  conflicts: ScheduleConflict[];
  /** Selected courses with no published entry in the chosen section. */
  unmatched: SelectedCourse[];
  /** Schedule ids involved in at least one conflict. */
  conflictingScheduleIds: Set<string>;
}

/**
 * Build a personalized weekly routine from the student's selected courses.
 * Conflicting classes are kept and reported — never silently dropped.
 */
export function buildPersonalRoutine(
  schedules: ClassSchedule[],
  selections: SelectedCourse[],
): PersonalRoutine {
  const entries: PersonalRoutineEntry[] = [];
  const unmatched: SelectedCourse[] = [];

  for (const selection of selections) {
    const target = normalizeCourseCode(selection.courseCode);
    const matched = schedules.filter(
      (entry) =>
        entry.isPublished &&
        entry.verificationStatus === 'verified' &&
        normalizeCourseCode(entry.courseCode) === target &&
        entry.sectionLabel === selection.sectionLabel,
    );
    if (matched.length === 0) {
      unmatched.push(selection);
      continue;
    }
    for (const schedule of matched) entries.push({ schedule, selection });
  }

  entries.sort(
    (a, b) =>
      ROUTINE_DAYS.indexOf(a.schedule.dayOfWeek) - ROUTINE_DAYS.indexOf(b.schedule.dayOfWeek) ||
      a.schedule.slotIndex - b.schedule.slotIndex ||
      a.schedule.courseCode.localeCompare(b.schedule.courseCode),
  );

  const conflicts: ScheduleConflict[] = [];
  const conflictingScheduleIds = new Set<string>();
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const a = entries[i];
      const b = entries[j];
      if (a.schedule.dayOfWeek !== b.schedule.dayOfWeek) continue;
      // The same published entry reached via two selections is not a conflict.
      if (a.schedule.id === b.schedule.id) continue;
      const overlap = intervalsOverlap(
        timeToMinutes(a.schedule.startTime),
        timeToMinutes(a.schedule.endTime),
        timeToMinutes(b.schedule.startTime),
        timeToMinutes(b.schedule.endTime),
      );
      if (!overlap) continue;
      conflicts.push({
        dayOfWeek: a.schedule.dayOfWeek,
        a,
        b,
        overlapLabel: `${a.schedule.timeLabel} overlaps ${b.schedule.timeLabel}`,
      });
      conflictingScheduleIds.add(a.schedule.id);
      conflictingScheduleIds.add(b.schedule.id);
    }
  }

  return { entries, conflicts, unmatched, conflictingScheduleIds };
}

/** Group verified courses by their study-semester label, in semester order. */
export function groupCoursesBySemester(
  courses: Course[],
): Array<{ semesterLabel: string; courses: Course[] }> {
  const groups = new Map<string, Course[]>();
  for (const course of courses) {
    if (course.verificationStatus !== 'verified') continue;
    const label = course.packageSemesterLabel?.trim() || 'Other';
    const list = groups.get(label) ?? [];
    list.push(course);
    groups.set(label, list);
  }
  return [...groups.entries()]
    .map(([semesterLabel, list]) => ({
      semesterLabel,
      courses: list.sort((a, b) => a.displayCode.localeCompare(b.displayCode)),
    }))
    .sort((a, b) => semesterLabelOrder(a.semesterLabel) - semesterLabelOrder(b.semesterLabel));
}
