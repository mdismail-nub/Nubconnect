/**
 * Admin file-upload import parser for NUB Connect.
 *
 * Pure, testable parsing of class-routine / registration-package files into the
 * existing academic data model. The heavy file readers (SheetJS, pdf.js) are
 * loaded lazily via dynamic import in `parseImportFile`, so students never
 * download them; the row/line parsers below operate on plain grids and text
 * lines and are unit-tested directly.
 *
 * Honesty rules:
 * - Nothing is invented. A row that cannot be parsed confidently becomes a
 *   warning + an `imported_records` entry (Data Verification queue), never a
 *   guessed published record.
 * - IDs are deterministic, so re-uploading the same file updates the same
 *   documents instead of duplicating them (merge/upsert in firestoreService).
 * - Faculty contact details found in a file go to `facultyPrivate` only and
 *   are never marked publicly visible by an import.
 */
import { ROUTINE_SLOTS } from './routine';
import type {
  AcademicEvent,
  ClassSchedule,
  Course,
  DataSource,
  DayOfWeek,
  Department,
  EventCategory,
  FacultyPrivate,
  FacultyPublic,
  ImportedRecord,
  Room,
  RoomType,
  Section,
  Semester,
} from '../types/academic';

export type ImportKind = 'routine' | 'registration';

export interface ImportFileStats {
  fileName: string;
  kind: ImportKind;
  /** Sheets for Excel/CSV, pages for PDF. */
  units: number;
  rowsSeen: number;
  rowsParsed: number;
  rowsFlagged: number;
}

export interface ImportPreview {
  kind: ImportKind;
  fileName: string;
  dataSource: DataSource;
  departments: Department[];
  semesters: Semester[];
  sections: Section[];
  courses: Course[];
  faculty: FacultyPublic[];
  facultyPrivate: FacultyPrivate[];
  rooms: Room[];
  schedules: ClassSchedule[];
  events: AcademicEvent[];
  /** Low-confidence / conflicting rows for the Data Verification queue. */
  flagged: ImportedRecord[];
  warnings: string[];
  stats: ImportFileStats;
}

export interface ImportParseOptions {
  fileName: string;
  kind: ImportKind;
  /** Department the file belongs to when the file itself does not say. */
  departmentId?: string;
  departmentCode?: string;
  /** Current semester, used when the file does not name one. */
  fallbackSemesterId?: string;
  fallbackSemesterName?: string;
  /** Known faculty by initials, for matching routine initials to people. */
  knownFacultyByInitials?: Record<string, { id: string; fullName: string }>;
  /** Known courses by normalized code, for titles/lab flags on schedules. */
  knownCourseByCode?: Record<string, { id: string; title?: string; isLab: boolean }>;
}

type PackageContext = 'ID_HOLDER_41' | 'PROGRAM_ID_42' | 'ROUTINE_ONLY';
type CellValue = string | number | boolean | Date | null | undefined;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Deterministic short hash (FNV-1a) for stable document IDs. */
export function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function normalizeCourseCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

/** "CSE2215" -> "CSE 2215" (display form used across the site). */
export function displayCourseCode(code: string): string {
  const match = /^([A-Z]{2,5})(\d{3,4}[A-Z]?)$/.exec(code);
  return match ? `${match[1]} ${match[2]}` : code;
}

export const COURSE_CODE_RE = /\b([A-Za-z]{2,5})\s?-?\s?(\d{3,4}[A-Za-z]?)\b/;

export function extractCourseCode(text: string): string | null {
  const match = COURSE_CODE_RE.exec(text);
  if (!match) return null;
  const prefix = match[1].toUpperCase();
  // Avoid matching years / room-ish tokens that are not course prefixes.
  if (['AM', 'PM', 'ID', 'NO', 'SL', 'PAGE', 'ROOM'].includes(prefix)) return null;
  return `${prefix}${match[2].toUpperCase()}`;
}

const DAY_ALIASES: Record<string, DayOfWeek> = {
  sat: 'SATURDAY', saturday: 'SATURDAY',
  sun: 'SUNDAY', sunday: 'SUNDAY',
  mon: 'MONDAY', monday: 'MONDAY',
  tue: 'TUESDAY', tues: 'TUESDAY', tuesday: 'TUESDAY',
  wed: 'WEDNESDAY', wednesday: 'WEDNESDAY',
  thu: 'THURSDAY', thur: 'THURSDAY', thurs: 'THURSDAY', thursday: 'THURSDAY',
};

export function parseDayOfWeek(raw: string): DayOfWeek | null {
  const key = raw.trim().toLowerCase().replace(/[^a-z]/g, '');
  return DAY_ALIASES[key] ?? null;
}

export function isFriday(raw: string): boolean {
  return /^(fri|friday)$/i.test(raw.trim().replace(/[^a-z]/gi, ''));
}

/** Section labels look like 5A, 10H, 2, 11B. Returns normalized label or null. */
export function normalizeSectionLabel(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^(section|sec\.?|group)\s*[:#-]?/i, '')
    .replace(/\s+/g, '')
    .toUpperCase();
  if (/^\d{1,2}[A-Z]?$/.test(cleaned)) return cleaned;
  return null;
}

export interface ParsedTimeRange {
  startTime: string; // "11:00" 24h
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  timeLabel: string; // "11:00 AM - 12:20 PM"
}

function toMinutes(hour: number, minute: number, meridiem?: string): number | null {
  if (minute < 0 || minute > 59 || hour < 0 || hour > 24) return null;
  let h = hour;
  if (meridiem) {
    const pm = meridiem.toLowerCase().startsWith('p');
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  } else if (h >= 1 && h <= 7) {
    // Class routines run 8 AM - 6 PM; a bare "1:00" / "2.30" means PM.
    h += 12;
  }
  return h * 60 + minute;
}

export function formatTimeLabel(startMinutes: number, endMinutes: number): string {
  const fmt = (mins: number) => {
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const meridiem = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${meridiem}`;
  };
  return `${fmt(startMinutes)} - ${fmt(endMinutes)}`;
}

function minutesToHHMM(mins: number): string {
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

const TIME_TOKEN_RE = /(\d{1,2})[:.](\d{2})\s*(am|pm)?/gi;

/**
 * Parse a time range from text like "11:00 AM - 12:20 PM", "11.00-12.20",
 * "9:30 to 10:50", or a single start time paired with a known duration slot.
 * Returns null when no confident range is present.
 */
export function parseTimeRange(raw: string): ParsedTimeRange | null {
  const tokens = [...raw.matchAll(TIME_TOKEN_RE)];
  if (tokens.length < 2) return null;
  const [first, second] = tokens;
  // A trailing meridiem applies to both ends ("11:00 - 12:20 PM" is not
  // assumed: only inherit when it keeps start < end and start stays >= 8 AM).
  let start = toMinutes(Number(first[1]), Number(first[2]), first[3]);
  const end = toMinutes(Number(second[1]), Number(second[2]), second[3] ?? first[3]);
  if (start === null || end === null) return null;
  if (!first[3] && second[3] && start >= end) {
    const retry = toMinutes(Number(first[1]), Number(first[2]), second[3]);
    if (retry !== null && retry < end) start = retry;
  }
  if (end <= start) return null;
  if (end - start > 6 * 60) return null; // not a single class slot
  return {
    startTime: minutesToHHMM(start),
    endTime: minutesToHHMM(end),
    startMinutes: start,
    endMinutes: end,
    timeLabel: formatTimeLabel(start, end),
  };
}

/** Parse one time cell (string, Excel fraction, or Date) to minutes. */
export function parseTimeCell(value: CellValue): number | null {
  if (value instanceof Date) return value.getHours() * 60 + value.getMinutes();
  if (typeof value === 'number') {
    if (value > 0 && value < 1) return Math.round(value * 24 * 60);
    return null;
  }
  if (typeof value !== 'string') return null;
  const match = /(\d{1,2})[:.](\d{2})\s*(am|pm)?/i.exec(value.trim());
  if (!match) return null;
  return toMinutes(Number(match[1]), Number(match[2]), match[3]);
}

export function timeRangeFromMinutes(start: number, end: number): ParsedTimeRange | null {
  if (end <= start || end - start > 6 * 60) return null;
  return {
    startTime: minutesToHHMM(start),
    endTime: minutesToHHMM(end),
    startMinutes: start,
    endMinutes: end,
    timeLabel: formatTimeLabel(start, end),
  };
}

/**
 * Firestore rules only allow slotIndex 1-6 (the site's six daily slots).
 * Map a real time range to the slot it overlaps most; the exact start/end
 * times from the file are always preserved on the schedule itself.
 * Returns null when the class falls outside every known slot.
 */
export function slotIndexForRange(range: ParsedTimeRange): number | null {
  let best: { slotIndex: number; overlap: number } | null = null;
  for (const slot of ROUTINE_SLOTS) {
    const [sh, sm] = slot.startTime.split(':').map(Number);
    const [eh, em] = slot.endTime.split(':').map(Number);
    const overlap = Math.min(range.endMinutes, eh * 60 + em) - Math.max(range.startMinutes, sh * 60 + sm);
    if (overlap > 0 && (!best || overlap > best.overlap)) {
      best = { slotIndex: slot.slotIndex, overlap };
    }
  }
  return best?.slotIndex ?? null;
}

export function sanitizeRoomId(roomNumber: string): string {
  return `room-${roomNumber.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`;
}

export function inferRoomType(roomNumber: string): RoomType {
  const upper = roomNumber.toUpperCase();
  if (upper.includes('LAB-EEE') || upper.includes('EEE')) return 'EEE Lab';
  if (upper.includes('PHYSICS')) return 'Physics Lab';
  if (upper.includes('LAB')) return 'Computer Lab';
  return 'Classroom';
}

const KNOWN_DEPARTMENTS: Record<string, string> = {
  CSE: 'Department of Computer Science and Engineering',
  EEE: 'Department of Electrical and Electronic Engineering',
  BBA: 'Department of Business Administration',
  ENG: 'Department of English',
};

const SEMESTER_RE = /\b(Spring|Summer|Fall|Autumn|Winter)\s*-?\s*(20\d{2})\b/i;

export function detectSemesterLabel(text: string): string | null {
  const match = SEMESTER_RE.exec(text);
  if (!match) return null;
  const season = match[1][0].toUpperCase() + match[1].slice(1).toLowerCase();
  return `${season} ${match[2]}`;
}

export function detectPackageContext(text: string): PackageContext | null {
  if (/id\s*holder\s*-?\s*41|program\s*id\s*(code\s*)?41|\b41\b.*advisor/i.test(text)) return 'ID_HOLDER_41';
  if (/program\s*id\s*(code\s*)?42|id\s*holder\s*-?\s*42/i.test(text)) return 'PROGRAM_ID_42';
  return null;
}

function cellText(value: CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim();
}

function truncate(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value;
}

// ---------------------------------------------------------------------------
// Preview builder (shared by Excel grids and PDF lines)
// ---------------------------------------------------------------------------

interface ScheduleInput {
  day: DayOfWeek | null;
  dayRaw?: string;
  range: ParsedTimeRange | null;
  courseCode: string | null;
  courseTitle?: string;
  sectionLabel: string | null;
  roomNumber: string | null;
  facultyInitials?: string;
  facultyName?: string;
  isLabHint?: boolean;
  sourcePage?: number;
  raw: string;
}

const MAX_FLAGGED = 300;

class PreviewBuilder {
  readonly preview: ImportPreview;
  private readonly opts: ImportParseOptions;
  private readonly seen = {
    departments: new Map<string, Department>(),
    semesters: new Map<string, Semester>(),
    sections: new Map<string, Section>(),
    courses: new Map<string, Course>(),
    faculty: new Map<string, FacultyPublic>(),
    facultyPrivate: new Map<string, FacultyPrivate>(),
    rooms: new Map<string, Room>(),
    schedules: new Map<string, ClassSchedule>(),
    events: new Map<string, AcademicEvent>(),
    flagged: new Map<string, ImportedRecord>(),
  };
  private warningSet = new Set<string>();
  departmentId: string;
  departmentCode: string;
  /**
   * Strength of the signal that set the department: 0 = caller default,
   * 1 = department-code mention, 2 = registration-package context,
   * 3 = explicit "Department of ...". A stronger signal may replace a
   * weaker one; an equal/weaker conflicting mention never flips it.
   */
  private departmentStrength = 0;
  semesterId: string;
  semesterName: string;
  private semesterDetected = false;
  packageContext: PackageContext | null = null;
  rowsSeen = 0;
  rowsParsed = 0;

  constructor(opts: ImportParseOptions) {
    this.opts = opts;
    this.departmentCode = (opts.departmentCode ?? 'CSE').toUpperCase();
    this.departmentId = opts.departmentId ?? this.departmentCode.toLowerCase();
    this.semesterName = opts.fallbackSemesterName ?? 'Current Semester';
    this.semesterId = opts.fallbackSemesterId ?? slugify(this.semesterName);
    const sourceId = `src-import-${opts.kind}-${stableHash(opts.fileName.toLowerCase())}`;
    this.preview = {
      kind: opts.kind,
      fileName: opts.fileName,
      dataSource: {
        id: sourceId,
        title: truncate(
          opts.kind === 'routine' ? `Class Routine (${opts.fileName})` : `Registration Package (${opts.fileName})`,
          200,
        ),
        fileName: truncate(opts.fileName, 200),
        pageCount: 1,
      },
      departments: [], semesters: [], sections: [], courses: [], faculty: [],
      facultyPrivate: [], rooms: [], schedules: [], events: [], flagged: [],
      warnings: [],
      stats: { fileName: opts.fileName, kind: opts.kind, units: 0, rowsSeen: 0, rowsParsed: 0, rowsFlagged: 0 },
    };
  }

  get sourceDocument(): string {
    return truncate(this.opts.fileName, 200);
  }

  warn(message: string): void {
    if (!this.warningSet.has(message)) {
      this.warningSet.add(message);
      this.preview.warnings.push(message);
    }
  }

  /**
   * Lock the department from the strongest signal seen so far. Later
   * incidental mentions of other departments (a CSE registration package
   * referencing EEE/BBA, cross-department course notes, ...) must never
   * flip the context that the semester/sections/schedules are built under.
   */
  private setDepartment(code: string, strength: number, source: string): void {
    const nextCode = code.toUpperCase();
    if (nextCode === this.departmentCode) {
      this.departmentStrength = Math.max(this.departmentStrength, strength);
      return;
    }
    if (strength <= this.departmentStrength) {
      if (this.departmentStrength > 0) {
        this.warn(
          `File also mentions department ${nextCode} (${source}), but the department was already locked to ${this.departmentCode} by an earlier, stronger signal. Keeping ${this.departmentCode}; check Data Verification if this file really belongs to ${nextCode}.`,
        );
      }
      return;
    }
    const oldId = this.departmentId;
    this.departmentCode = nextCode;
    this.departmentId = nextCode.toLowerCase();
    this.departmentStrength = strength;
    // Records already built under the weaker signal move with the lock, so
    // semester/sections/courses/rooms/schedules/faculty stay consistent.
    const retag = (records: Iterable<{ departmentId?: string }>) => {
      for (const record of records) {
        if (record.departmentId === oldId) record.departmentId = this.departmentId;
      }
    };
    retag(this.seen.semesters.values());
    retag(this.seen.sections.values());
    retag(this.seen.courses.values());
    retag(this.seen.rooms.values());
    retag(this.seen.schedules.values());
    retag(this.seen.faculty.values());
  }

  /** Learn department/semester/context from title text found in the file. */
  learnContext(text: string): void {
    const semester = detectSemesterLabel(text);
    if (semester && !this.semesterDetected) {
      this.semesterDetected = true;
      this.semesterName = semester;
      this.semesterId = slugify(semester);
    }
    const context = detectPackageContext(text);
    if (context && !this.packageContext) {
      this.packageContext = context;
      // Program ID 41/42 packages are CSE packages; that context outranks a
      // bare department-code mention but not an explicit department name.
      this.setDepartment('CSE', 2, 'registration package context');
      if (this.departmentCode === 'CSE') this.addDepartment('CSE', KNOWN_DEPARTMENTS.CSE);
    }
    const deptMatch = /department of ([a-z &]+)/i.exec(text);
    if (deptMatch) {
      const name = `Department of ${deptMatch[1].trim().replace(/\s+/g, ' ')}`;
      const known = Object.entries(KNOWN_DEPARTMENTS).find(([, v]) => v.toLowerCase() === name.toLowerCase());
      if (known) {
        this.setDepartment(known[0], 3, `"${known[1]}"`);
        if (this.departmentCode === known[0]) this.addDepartment(known[0], known[1]);
      }
    }
    const codeMatch = /\b(CSE|EEE|BBA|ENG)\b/.exec(text.toUpperCase());
    if (codeMatch && /routine|registration|department|semester/i.test(text)) {
      // A code mention only establishes the department when nothing
      // stronger (or an earlier code) has locked it yet.
      this.setDepartment(codeMatch[1], 1, 'department-code mention');
    }
  }

  addDepartment(code: string, name?: string): void {
    const id = code.toLowerCase();
    if (this.seen.departments.has(id)) return;
    const resolvedName = name ?? KNOWN_DEPARTMENTS[code.toUpperCase()];
    if (!resolvedName) {
      this.warn(`Department "${code}" was created with its code as the name. Rename it in Catalog if needed.`);
    }
    this.seen.departments.set(id, {
      id,
      code: code.toUpperCase(),
      name: truncate(resolvedName ?? code.toUpperCase(), 128),
      shortName: code.toUpperCase(),
      status: 'active',
      isActive: true,
    });
  }

  ensureSemester(): void {
    if (this.seen.semesters.has(this.semesterId)) return;
    const isFallback = this.semesterId === this.opts.fallbackSemesterId;
    this.seen.semesters.set(this.semesterId, {
      id: this.semesterId,
      departmentId: this.departmentId,
      name: this.semesterName,
      code: this.semesterName.toUpperCase().replace(/\s+/g, '-'),
      // Never silently switch the site's current semester on import; the
      // existing current semester stays current until an admin changes it.
      isCurrent: isFallback,
      isPublished: true,
      routinePublished: this.opts.kind === 'routine',
      lastUpdatedDisplay: `Imported from ${truncate(this.opts.fileName, 40)}`,
      sourceDocument: this.sourceDocument,
    });
    if (!this.semesterDetected && !this.opts.fallbackSemesterId) {
      this.warn('No semester name (like "Spring 2027") was found in the file, so records were attached to the current semester.');
    }
    if (this.semesterDetected && !isFallback) {
      this.warn(`"${this.semesterName}" will be added as a published semester. It will not replace the current semester automatically.`);
    }
  }

  addSection(label: string): Section {
    const id = `sec-${label.toLowerCase()}`;
    let section = this.seen.sections.get(id);
    if (!section) {
      section = {
        id,
        departmentId: this.departmentId,
        semesterId: this.semesterId,
        label,
        isPublished: true,
        sourceDocument: this.sourceDocument,
      };
      this.seen.sections.set(id, section);
    }
    return section;
  }

  addRoom(roomNumber: string): Room {
    const id = sanitizeRoomId(roomNumber);
    let room = this.seen.rooms.get(id);
    if (!room) {
      room = {
        id,
        roomNumber: truncate(roomNumber, 64),
        roomType: inferRoomType(roomNumber),
        // Capacity/availability are never invented by an import.
        verifiedCapacity: null,
        capacityVerified: false,
        availabilityConfirmed: false,
        departmentId: this.departmentId,
        isActive: true,
        notes: `Imported from ${truncate(this.opts.fileName, 120)}. Capacity awaits administrative verification.`,
        sourceDocument: this.sourceDocument,
      };
      this.seen.rooms.set(id, room);
    }
    return room;
  }

  addCourse(input: {
    code: string;
    title?: string;
    credits?: number;
    prerequisites?: string;
    packageSemesterLabel?: string;
    packageGroupLabel?: string;
    sourcePage?: number;
  }): Course {
    const code = normalizeCourseCode(input.code);
    const existing = this.seen.courses.get(code);
    const isLab = Boolean(
      input.title && /\blab\b|laboratory/i.test(input.title),
    );
    if (existing) {
      // Merge richer details from later rows of the same file.
      if (!existing.title && input.title) existing.title = truncate(input.title, 200);
      if (existing.credits === undefined && input.credits !== undefined) existing.credits = input.credits;
      if (!existing.prerequisites && input.prerequisites) existing.prerequisites = truncate(input.prerequisites, 200);
      if (!existing.packageSemesterLabel && input.packageSemesterLabel) existing.packageSemesterLabel = input.packageSemesterLabel;
      existing.isLab = existing.isLab || isLab;
      return existing;
    }
    const context: PackageContext = this.packageContext ?? 'ROUTINE_ONLY';
    const course: Course = {
      id: `course-${context.toLowerCase()}-${code.toLowerCase()}`,
      departmentId: this.departmentId,
      semesterId: this.semesterId,
      code,
      displayCode: displayCourseCode(code),
      title: input.title ? truncate(input.title, 200) : undefined,
      credits: input.credits,
      prerequisites: input.prerequisites ? truncate(input.prerequisites, 200) : undefined,
      packageContext: context,
      packageSemesterLabel: input.packageSemesterLabel,
      packageGroupLabel: input.packageGroupLabel,
      isLab,
      verificationStatus: 'verified',
      sourceDocument: this.sourceDocument,
      sourcePage: input.sourcePage,
    };
    this.seen.courses.set(code, course);
    return course;
  }

  addFaculty(input: {
    fullName: string;
    initials: string;
    designation?: string;
    departmentCode?: string;
    idRange?: string;
    phone?: string;
    email?: string;
    sourcePage?: number;
  }): FacultyPublic {
    const initials = input.initials.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 16) || 'FAC';
    const context = this.packageContext ?? 'ADMIN_ADDED';
    const id = `fac-${context.toLowerCase()}-${initials.toLowerCase()}`;
    let faculty = this.seen.faculty.get(id);
    if (!faculty) {
      faculty = {
        id,
        departmentId: input.departmentCode ? input.departmentCode.toLowerCase() : this.departmentId,
        fullName: truncate(input.fullName, 160),
        initials,
        designation: input.designation ? truncate(input.designation, 160) : undefined,
        // Contacts from an uploaded file are private until an admin
        // explicitly marks them public, exactly like the seed data.
        publicContactVisible: false,
        advisorContext: context,
        idRange: input.idRange ? truncate(input.idRange, 100) : undefined,
        verificationStatus: 'verified',
        isActive: true,
        sourceDocument: this.sourceDocument,
        sourcePage: input.sourcePage,
      };
      this.seen.faculty.set(id, faculty);
    } else if (!faculty.designation && input.designation) {
      faculty.designation = truncate(input.designation, 160);
    }
    if (input.phone || input.email) {
      const existingPrivate = this.seen.facultyPrivate.get(id);
      this.seen.facultyPrivate.set(id, {
        facultyId: id,
        personalPhone: existingPrivate?.personalPhone ?? (input.phone ? truncate(input.phone, 40) : undefined),
        personalEmail: existingPrivate?.personalEmail ?? (input.email ? truncate(input.email, 160) : undefined),
        sourceDocument: this.sourceDocument,
        sourcePage: input.sourcePage,
      });
    }
    return faculty;
  }

  flag(input: {
    recordType: ImportedRecord['recordType'];
    raw: string;
    reason: string;
    sourcePage?: number;
    targetCollection?: string;
    targetId?: string;
    originalValue?: Record<string, unknown>;
  }): void {
    const id = `imp-import-${stableHash(`${this.preview.dataSource.id}|${input.recordType}|${input.raw}|${input.reason}`)}`;
    if (this.seen.flagged.has(id)) return;
    if (this.seen.flagged.size >= MAX_FLAGGED) {
      this.warn(`More than ${MAX_FLAGGED} rows needed review; only the first ${MAX_FLAGGED} were queued in Data Verification.`);
      return;
    }
    this.seen.flagged.set(id, {
      id,
      sourceId: this.preview.dataSource.id,
      sourceDocument: this.sourceDocument,
      sourcePage: input.sourcePage,
      recordType: input.recordType,
      context: this.opts.kind === 'routine' || !this.packageContext || this.packageContext === 'ROUTINE_ONLY'
        ? (this.opts.kind === 'routine' ? 'CLASS_ROUTINE' : 'PROGRAM_ID_42')
        : this.packageContext,
      targetCollection: input.targetCollection,
      targetId: input.targetId,
      originalValue: input.originalValue ?? { raw: truncate(input.raw, 500) },
      verificationStatus: 'pending',
      conflictDetails: truncate(input.reason, 500),
    });
  }

  addSchedule(input: ScheduleInput): void {
    this.rowsSeen += 1;
    const problems: string[] = [];
    if (!input.day) problems.push(input.dayRaw && isFriday(input.dayRaw)
      ? 'Friday classes are not part of the Saturday-Thursday routine model.'
      : 'Day could not be read.');
    if (!input.range) problems.push('Class time could not be read.');
    if (!input.courseCode) problems.push('Course code could not be read.');
    if (!input.roomNumber) problems.push('Room could not be read.');
    const slotIndex = input.range ? slotIndexForRange(input.range) : null;
    if (input.range && slotIndex === null) {
      problems.push(`Time ${input.range.timeLabel} is outside the six daily class slots.`);
    }
    if (problems.length > 0 || !input.day || !input.range || !input.courseCode || !input.roomNumber || slotIndex === null) {
      this.flag({
        recordType: 'class_schedule',
        raw: input.raw,
        reason: problems.join(' ') || 'Row could not be parsed confidently.',
        sourcePage: input.sourcePage,
        originalValue: {
          raw: truncate(input.raw, 500),
          day: input.dayRaw ?? input.day ?? '',
          courseCode: input.courseCode ?? '',
          sectionLabel: input.sectionLabel ?? '',
          roomNumber: input.roomNumber ?? '',
        },
      });
      return;
    }

    this.ensureSemester();
    const room = this.addRoom(input.roomNumber);
    const section = input.sectionLabel ? this.addSection(input.sectionLabel) : undefined;
    const knownCourse = this.opts.knownCourseByCode?.[input.courseCode];
    const parsedCourse = this.seen.courses.get(input.courseCode);
    const initials = input.facultyInitials?.toUpperCase().replace(/[^A-Z]/g, '') || undefined;
    const knownFaculty = initials ? this.opts.knownFacultyByInitials?.[initials] : undefined;
    const importedFaculty = initials
      ? [...this.seen.faculty.values()].find((f) => f.initials === initials)
      : undefined;

    const uncertain = !input.sectionLabel || !initials || initials === 'TBA';
    const id = [
      'sched', this.semesterId, input.day.toLowerCase(), slotIndex,
      room.id, (input.sectionLabel ?? 'nosec').toLowerCase(), input.courseCode.toLowerCase(),
    ].join('-');
    const schedule: ClassSchedule = {
      id: truncate(id, 128),
      departmentId: this.departmentId,
      semesterId: this.semesterId,
      sectionId: section?.id,
      sectionLabel: input.sectionLabel ?? '',
      courseId: parsedCourse?.id ?? knownCourse?.id,
      courseCode: displayCourseCode(input.courseCode),
      courseTitle: input.courseTitle ?? parsedCourse?.title ?? knownCourse?.title,
      isLab: Boolean(input.isLabHint || parsedCourse?.isLab || knownCourse?.isLab || room.roomType !== 'Classroom'),
      facultyId: importedFaculty?.id ?? knownFaculty?.id,
      facultyInitials: initials,
      facultyName: input.facultyName ?? importedFaculty?.fullName ?? knownFaculty?.fullName,
      roomId: room.id,
      roomNumber: room.roomNumber,
      dayOfWeek: input.day,
      slotIndex,
      startTime: input.range.startTime,
      endTime: input.range.endTime,
      timeLabel: input.range.timeLabel,
      isPublished: !uncertain,
      verificationStatus: uncertain ? 'flagged' : 'verified',
      sourceDocument: this.sourceDocument,
      sourcePage: input.sourcePage,
    };
    const duplicate = this.seen.schedules.get(schedule.id);
    if (duplicate) {
      if (duplicate.facultyInitials !== schedule.facultyInitials || duplicate.courseCode !== schedule.courseCode) {
        this.flag({
          recordType: 'class_schedule',
          raw: input.raw,
          reason: `Conflicting duplicate for ${schedule.dayOfWeek} ${schedule.timeLabel} in room ${schedule.roomNumber}; the first version was kept.`,
          sourcePage: input.sourcePage,
          targetCollection: 'class_schedules',
          targetId: schedule.id,
        });
      }
      return;
    }
    // Same section/day/slot with a different course or room is a conflict:
    // keep both out of the published routine until an admin reviews.
    if (input.sectionLabel) {
      const clash = [...this.seen.schedules.values()].find(
        (s) => s.sectionLabel === input.sectionLabel && s.dayOfWeek === input.day
          && s.slotIndex === slotIndex && s.id !== schedule.id,
      );
      if (clash) {
        schedule.isPublished = false;
        schedule.verificationStatus = 'flagged';
        this.flag({
          recordType: 'class_schedule',
          raw: input.raw,
          reason: `Section ${input.sectionLabel} already has ${clash.courseCode} on ${input.day} ${input.range.timeLabel}; this ${schedule.courseCode} entry was held for review.`,
          sourcePage: input.sourcePage,
          targetCollection: 'class_schedules',
          targetId: schedule.id,
        });
      }
    }
    this.seen.schedules.set(schedule.id, schedule);
    this.rowsParsed += 1;
    if (uncertain) {
      this.flag({
        recordType: 'class_schedule',
        raw: input.raw,
        reason: !input.sectionLabel
          ? 'Section was missing, so this class is held unpublished until reviewed.'
          : 'Faculty initials were missing or TBA, so this class is held unpublished until reviewed.',
        sourcePage: input.sourcePage,
        targetCollection: 'class_schedules',
        targetId: schedule.id,
        originalValue: {
          dayOfWeek: schedule.dayOfWeek, roomNumber: schedule.roomNumber,
          timeLabel: schedule.timeLabel, courseCode: schedule.courseCode,
          sectionLabel: schedule.sectionLabel, facultyInitials: initials ?? '',
        },
      });
    } else if (initials && !schedule.facultyName) {
      this.warn(`Faculty initials "${initials}" have no matching faculty record yet; the class was imported with initials only.`);
    }
  }

  addEvent(input: {
    title: string;
    startDate: string;
    endDate: string;
    dateDisplay: string;
    sourcePage?: number;
    raw: string;
  }): void {
    this.ensureSemester();
    const title = truncate(input.title.replace(/\s+/g, ' ').trim(), 250);
    if (title.length < 2) {
      this.flag({ recordType: 'calendar_event', raw: input.raw, reason: 'Calendar date found but the event title could not be read.', sourcePage: input.sourcePage });
      return;
    }
    const id = truncate(`cal-${slugify(title)}-${input.startDate}`, 128);
    if (this.seen.events.has(id)) return;
    const lower = title.toLowerCase();
    const category: EventCategory = /holiday|vacation|eid|puja|christmas|new year/.test(lower)
      ? 'holiday'
      : /last date|deadline|fine|payment|due/.test(lower)
        ? 'deadline'
        : /exam|midterm|final|test/.test(lower)
          ? 'examination'
          : /registration|admission|enroll/.test(lower)
            ? 'registration'
            : 'academic_activity';
    this.seen.events.set(id, {
      id,
      departmentId: this.departmentId,
      semesterId: this.semesterId,
      title,
      category,
      startDate: input.startDate,
      endDate: input.endDate,
      dateDisplay: truncate(input.dateDisplay, 80),
      sourceContext: this.packageContext && this.packageContext !== 'ROUTINE_ONLY' ? this.packageContext : 'ADMIN',
      sourceDocument: this.sourceDocument,
      sourcePage: input.sourcePage,
      hasConflict: false,
      isPublished: true,
      verificationStatus: 'verified',
    });
    this.rowsParsed += 1;
  }

  finish(units: number): ImportPreview {
    if (this.seen.schedules.size > 0 || this.seen.courses.size > 0 || this.seen.events.size > 0) {
      this.ensureSemester();
    }
    // A semester that gained routine entries is routine-published.
    const semester = this.seen.semesters.get(this.semesterId);
    if (semester && this.seen.schedules.size > 0) semester.routinePublished = true;
    this.preview.departments = [...this.seen.departments.values()];
    this.preview.semesters = [...this.seen.semesters.values()];
    this.preview.sections = [...this.seen.sections.values()];
    this.preview.courses = [...this.seen.courses.values()];
    this.preview.faculty = [...this.seen.faculty.values()];
    this.preview.facultyPrivate = [...this.seen.facultyPrivate.values()];
    this.preview.rooms = [...this.seen.rooms.values()];
    this.preview.schedules = [...this.seen.schedules.values()];
    this.preview.events = [...this.seen.events.values()];
    this.preview.flagged = [...this.seen.flagged.values()];
    this.preview.dataSource.pageCount = Math.max(1, units);
    this.preview.stats = {
      fileName: this.opts.fileName,
      kind: this.opts.kind,
      units,
      rowsSeen: this.rowsSeen,
      rowsParsed: this.rowsParsed,
      rowsFlagged: this.preview.flagged.length,
    };
    return this.preview;
  }
}

// ---------------------------------------------------------------------------
// Excel / CSV grids
// ---------------------------------------------------------------------------

export interface ImportSheet {
  name: string;
  rows: CellValue[][];
}

type ColumnRole =
  | 'day' | 'time' | 'startTime' | 'endTime' | 'courseCode' | 'courseTitle'
  | 'section' | 'room' | 'facultyInitials' | 'facultyName' | 'department'
  | 'semester' | 'credits' | 'prerequisites' | 'designation' | 'email'
  | 'phone' | 'date' | 'event' | 'idRange' | 'slot';

const HEADER_PATTERNS: Array<[ColumnRole, RegExp]> = [
  ['day', /^(day|weekday|class day)$/],
  ['time', /^(time|class time|time slot|slot time|schedule|period)$/],
  ['startTime', /^(start|start time|from|begin|beginning)$/],
  ['endTime', /^(end|end time|to|finish|ending)$/],
  ['courseCode', /^(course code|code|course|course no\.?|subject code|subject)$/],
  ['courseTitle', /^(course title|course name|title|subject name|name of course)$/],
  ['section', /^(section|sec\.?|group|batch|class section)$/],
  ['room', /^(room|room no\.?|room number|classroom|venue|lab|room\/lab)$/],
  ['facultyInitials', /^(faculty initials|initials|teacher initials|faculty|teacher|instructor|faculty code)$/],
  ['facultyName', /^(faculty name|teacher name|name|full name|advisor|advisor name)$/],
  ['department', /^(department|dept\.?|department code)$/],
  ['semester', /^(semester|term|session|semester label)$/],
  ['credits', /^(credits?|credit hours?|cr\.?|credit hr\.?)$/],
  ['prerequisites', /^(prerequisites?|pre-?requisites?|prereq\.?)$/],
  ['designation', /^(designation|position|title\/designation|rank)$/],
  ['email', /^(email|e-mail|mail|official email|personal email)$/],
  ['phone', /^(phone|mobile|contact|contact no\.?|phone no\.?|cell)$/],
  ['date', /^(date|dates|day & date|day and date)$/],
  ['event', /^(event|events|particulars|description|holiday|occasion|activity)$/],
  ['idRange', /^(id range|student id|id|id no\.?|range)$/],
  ['slot', /^(slot|period no\.?|class no\.?)$/],
];

function headerRole(cell: string): ColumnRole | null {
  const normalized = cell.toLowerCase().replace(/[^a-z/ ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized || normalized.length > 32) return null;
  for (const [role, pattern] of HEADER_PATTERNS) {
    if (pattern.test(normalized)) return role;
  }
  return null;
}

interface HeaderMap {
  rowIndex: number;
  columns: Partial<Record<ColumnRole, number>>;
  score: number;
}

function detectHeader(rows: CellValue[][]): HeaderMap | null {
  let best: HeaderMap | null = null;
  const scanLimit = Math.min(rows.length, 15);
  for (let r = 0; r < scanLimit; r += 1) {
    const columns: Partial<Record<ColumnRole, number>> = {};
    rows[r].forEach((cell, c) => {
      const role = headerRole(cellText(cell));
      if (role && columns[role] === undefined) columns[role] = c;
    });
    const score = Object.keys(columns).length;
    // A usable header names at least two known columns, one of them key.
    const hasKey = columns.courseCode !== undefined || columns.day !== undefined
      || columns.facultyName !== undefined || columns.event !== undefined || columns.date !== undefined;
    if (score >= 2 && hasKey && (!best || score > best.score)) {
      best = { rowIndex: r, columns, score };
    }
  }
  return best;
}

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PHONE_RE = /(?:\+?880)?01[3-9]\d{8}/;

function parseCredits(raw: string): number | undefined {
  const match = /(\d+(?:\.\d+)?)/.exec(raw);
  if (!match) return undefined;
  const value = Number(match[1]);
  return value > 0 && value <= 12 ? value : undefined;
}

/** Parse one routine cell like "CSE2215 (5A) MUN" or "CSE 2215 Lab - 5A - MUN". */
export function parseRoutineCell(text: string): {
  courseCode: string | null;
  sectionLabel: string | null;
  facultyInitials?: string;
  isLab: boolean;
} {
  const courseCode = extractCourseCode(text);
  const isLab = /\blab\b/i.test(text);
  let rest = text;
  if (courseCode) {
    rest = rest.replace(COURSE_CODE_RE, ' ');
  }
  rest = rest.replace(/\blab(oratory)?\b/gi, ' ');
  const sectionMatch = /\(?\b(\d{1,2}[A-Za-z])\b\)?/.exec(rest)
    ?? /section\s*[:#-]?\s*(\d{1,2}[A-Za-z]?)/i.exec(rest);
  const sectionLabel = sectionMatch ? normalizeSectionLabel(sectionMatch[1]) : null;
  if (sectionMatch) rest = rest.replace(sectionMatch[0], ' ');
  const initialsCandidates = [...rest.replace(/[^A-Za-z ]/g, ' ').matchAll(/\b([A-Z]{2,4})\b/g)]
    .map((m) => m[1])
    .filter((token) => !['AM', 'PM', 'LAB', 'TBA', 'ROOM'].includes(token));
  const facultyInitials = initialsCandidates[initialsCandidates.length - 1];
  return { courseCode, sectionLabel, facultyInitials, isLab };
}

function rowText(row: CellValue[]): string {
  return row.map(cellText).filter(Boolean).join(' | ');
}

function parseGridRows(builder: PreviewBuilder, sheet: ImportSheet, header: HeaderMap): void {
  const { columns } = header;
  // Context from title rows above the header (merged titles etc.).
  for (let r = 0; r < header.rowIndex; r += 1) builder.learnContext(rowText(sheet.rows[r]));
  builder.learnContext(sheet.name);
  const sheetSection = normalizeSectionLabel(sheet.name.replace(/section/i, ''));
  let currentDay: DayOfWeek | null = null;
  let currentSection: string | null = sheetSection;
  let currentSemesterLabel: string | undefined;

  for (let r = header.rowIndex + 1; r < sheet.rows.length; r += 1) {
    const row = sheet.rows[r];
    const text = rowText(row);
    if (!text) continue;
    const get = (role: ColumnRole): string => {
      const idx = columns[role];
      return idx === undefined ? '' : cellText(row[idx]);
    };
    const getCell = (role: ColumnRole): CellValue => {
      const idx = columns[role];
      return idx === undefined ? undefined : row[idx];
    };

    // Section / semester sub-header rows inside a sheet.
    const sectionHeader = /section\s*[:#-]?\s*(\d{1,2}[A-Za-z]?)/i.exec(text);
    if (sectionHeader && !extractCourseCode(text)) {
      currentSection = normalizeSectionLabel(sectionHeader[1]) ?? currentSection;
      builder.learnContext(text);
      continue;
    }
    const semesterInRow = detectSemesterLabel(text);
    if (semesterInRow && !extractCourseCode(text) && text.length < 80 && !get('date') && !get('event')) {
      builder.learnContext(text);
      continue;
    }

    const dayRaw = get('day');
    const day: DayOfWeek | null = dayRaw ? parseDayOfWeek(dayRaw) : currentDay;
    if (day) currentDay = day;

    const dateRaw = get('date');
    const eventRaw = get('event');
    const courseRaw = get('courseCode');
    const courseCode = courseRaw ? extractCourseCode(courseRaw) : null;
    const titleRaw = get('courseTitle');
    const facultyNameRaw = get('facultyName');
    const initialsRaw = get('facultyInitials');

    // Academic calendar rows.
    if (dateRaw && eventRaw && !courseCode) {
      builder.rowsSeen += 1;
      const parsedDate = parseDateRange(dateRaw, builder);
      if (parsedDate) {
        builder.addEvent({ title: eventRaw, ...parsedDate, raw: text });
      } else {
        builder.flag({ recordType: 'calendar_event', raw: text, reason: `Date "${dateRaw}" could not be read confidently.` });
      }
      continue;
    }

    // Faculty directory rows (name + initials/designation/contact).
    const looksLikeFaculty = facultyNameRaw
      && /[A-Za-z]{2,}/.test(facultyNameRaw)
      && !courseCode
      && (initialsRaw || get('designation') || get('email') || get('phone') || get('idRange'));
    if (looksLikeFaculty && columns.day === undefined && columns.time === undefined) {
      builder.rowsSeen += 1;
      const initials = initialsRaw.replace(/[^A-Za-z]/g, '').toUpperCase()
        || facultyNameRaw.split(/\s+/).map((w) => w[0]).join('').slice(0, 4).toUpperCase();
      builder.addFaculty({
        fullName: facultyNameRaw,
        initials,
        designation: get('designation') || undefined,
        departmentCode: get('department') ? get('department').toUpperCase().slice(0, 8) : undefined,
        idRange: get('idRange') || undefined,
        phone: (get('phone').match(PHONE_RE)?.[0]) ?? undefined,
        email: (get('email').match(EMAIL_RE)?.[0]) ?? undefined,
      });
      builder.rowsParsed += 1;
      continue;
    }

    // Course catalogue rows (registration package).
    const credits = parseCredits(get('credits'));
    const isCourseRow = courseCode && (titleRaw || credits !== undefined || get('prerequisites'))
      && columns.day === undefined && columns.room === undefined;
    if (isCourseRow) {
      builder.rowsSeen += 1;
      const semesterLabel = get('semester') || currentSemesterLabel;
      builder.addCourse({
        code: courseCode,
        title: titleRaw || undefined,
        credits,
        prerequisites: get('prerequisites') && get('prerequisites') !== '0' ? get('prerequisites') : undefined,
        packageSemesterLabel: semesterLabel ? truncate(semesterLabel, 32) : undefined,
        packageGroupLabel: get('section') ? truncate(get('section'), 32) : undefined,
      });
      builder.rowsParsed += 1;
      continue;
    }

    // Routine rows.
    if (courseCode || columns.day !== undefined || columns.time !== undefined || columns.room !== undefined) {
      let range: ParsedTimeRange | null = null;
      const timeRaw = get('time');
      if (timeRaw) range = parseTimeRange(timeRaw);
      if (!range && (columns.startTime !== undefined || columns.endTime !== undefined)) {
        const start = parseTimeCell(getCell('startTime'));
        const end = parseTimeCell(getCell('endTime'));
        if (start !== null && end !== null) range = timeRangeFromMinutes(start, end);
      }
      if (!range && columns.slot !== undefined) {
        const slotNum = Number(get('slot'));
        const slot = ROUTINE_SLOTS.find((s) => s.slotIndex === slotNum);
        if (slot) range = parseTimeRange(slot.timeLabel);
      }
      const cellParsed = courseRaw && !titleRaw ? parseRoutineCell(courseRaw) : null;
      const sectionLabel = normalizeSectionLabel(get('section')) ?? cellParsed?.sectionLabel ?? currentSection;
      const initials = (initialsRaw.replace(/[^A-Za-z]/g, '').toUpperCase() || cellParsed?.facultyInitials) || undefined;
      if (courseCode && (titleRaw || credits !== undefined)) {
        builder.addCourse({ code: courseCode, title: titleRaw || undefined, credits });
      }
      builder.addSchedule({
        day,
        dayRaw: dayRaw || undefined,
        range,
        courseCode,
        courseTitle: titleRaw || undefined,
        sectionLabel,
        roomNumber: get('room') || null,
        facultyInitials: initials,
        facultyName: facultyNameRaw && initialsRaw ? facultyNameRaw : undefined,
        isLabHint: cellParsed?.isLab,
        raw: text,
      });
      continue;
    }

    if (/^\d+(st|nd|rd|th)\s*(semester)?$/i.test(text.trim())) {
      currentSemesterLabel = text.trim();
    }
  }
}

/**
 * Matrix routine sheets: time ranges across the top, day or room down the
 * side, class cells like "CSE2215 (5A) MUN". Also handles the transposed
 * form (days across the top, times down the side) when detectable.
 */
function parseMatrixSheet(builder: PreviewBuilder, sheet: ImportSheet): boolean {
  const rows = sheet.rows;
  let headerRow = -1;
  let timeColumns: Array<{ col: number; range: ParsedTimeRange }> = [];
  for (let r = 0; r < Math.min(rows.length, 12); r += 1) {
    const found: Array<{ col: number; range: ParsedTimeRange }> = [];
    rows[r].forEach((cell, c) => {
      const range = parseTimeRange(cellText(cell));
      if (range) found.push({ col: c, range });
    });
    if (found.length >= 2) {
      headerRow = r;
      timeColumns = found;
      break;
    }
  }
  if (headerRow === -1) return false;
  for (let r = 0; r < headerRow; r += 1) builder.learnContext(rowText(rows[r]));
  builder.learnContext(sheet.name);
  const sheetDay = parseDayOfWeek(sheet.name);
  const sheetSection = normalizeSectionLabel(sheet.name.replace(/section/i, ''));
  let currentDay: DayOfWeek | null = sheetDay;

  for (let r = headerRow + 1; r < rows.length; r += 1) {
    const row = rows[r];
    const label = cellText(row[0]);
    const labelDay = parseDayOfWeek(label);
    if (labelDay) currentDay = labelDay;
    const labelSection = normalizeSectionLabel(label);
    const looksLikeRoom = /^[\w()/-]{1,16}$/.test(label) && /\d/.test(label) && !labelDay;
    for (const { col, range } of timeColumns) {
      const cell = cellText(row[col]);
      if (!cell || /^[-–—x]+$/i.test(cell)) continue;
      const parsed = parseRoutineCell(cell);
      if (!parsed.courseCode) {
        builder.rowsSeen += 1;
        builder.flag({
          recordType: 'class_schedule',
          raw: `${label} | ${range.timeLabel} | ${cell}`,
          reason: 'Class cell did not contain a readable course code.',
        });
        continue;
      }
      builder.addSchedule({
        day: currentDay,
        dayRaw: labelDay ? label : undefined,
        range,
        courseCode: parsed.courseCode,
        sectionLabel: parsed.sectionLabel ?? labelSection ?? sheetSection,
        roomNumber: looksLikeRoom ? label : null,
        facultyInitials: parsed.facultyInitials,
        isLabHint: parsed.isLab,
        raw: `${label} | ${range.timeLabel} | ${cell}`,
      });
    }
  }
  return true;
}

export function parseExcelSheets(sheets: ImportSheet[], opts: ImportParseOptions): ImportPreview {
  const builder = new PreviewBuilder(opts);
  builder.learnContext(opts.fileName);
  for (const sheet of sheets) {
    if (sheet.rows.length === 0) continue;
    const header = detectHeader(sheet.rows);
    if (header) {
      parseGridRows(builder, sheet, header);
    } else if (!parseMatrixSheet(builder, sheet)) {
      // Last resort: treat rows as text lines (single-column exports).
      const lines = sheet.rows.map(rowText).filter(Boolean);
      parseTextLines(builder, lines.map((text) => ({ text })));
    }
  }
  return builder.finish(sheets.length);
}

// ---------------------------------------------------------------------------
// Dates (academic calendar)
// ---------------------------------------------------------------------------

const MONTHS: Record<string, number> = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4,
  may: 5, june: 6, jun: 6, july: 7, jul: 7, august: 8, aug: 8,
  september: 9, sep: 9, sept: 9, october: 10, oct: 10, november: 11, nov: 11,
  december: 12, dec: 12,
};

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export interface ParsedDateRange {
  startDate: string;
  endDate: string;
  dateDisplay: string;
}

/**
 * Parse calendar dates: "06 December 2026", "December 6, 2026",
 * "08-10 January 2027", "08 January - 10 January 2027", "2026-12-06".
 * Numeric d/m/y is read day-first (Bangladesh convention) with a warning.
 */
export function parseDateRange(raw: string, builder?: PreviewBuilder): ParsedDateRange | null {
  const text = raw.replace(/\s+/g, ' ').trim();
  const display = truncate(text, 80);

  let match = /(\d{4})-(\d{1,2})-(\d{1,2})(?:\s*(?:-|–|to)\s*(\d{4})-(\d{1,2})-(\d{1,2}))?/.exec(text);
  if (match) {
    const start = isoDate(Number(match[1]), Number(match[2]), Number(match[3]));
    const end = match[4] ? isoDate(Number(match[4]), Number(match[5]), Number(match[6])) : start;
    if (start && end) return { startDate: start, endDate: end, dateDisplay: display };
    return null;
  }

  // "08 - 10 January 2027" / "08 January - 10 January 2027" / "06 December 2026"
  match = /(\d{1,2})(?:st|nd|rd|th)?\s*(?:([A-Za-z]+)\s*)?(?:-|–|—|to)\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s*,?\s*(20\d{2})/.exec(text);
  if (match) {
    const endMonth = MONTHS[match[4].toLowerCase()];
    const startMonth = match[2] ? MONTHS[match[2].toLowerCase()] : endMonth;
    const year = Number(match[5]);
    if (startMonth && endMonth) {
      const start = isoDate(year, startMonth, Number(match[1]));
      const end = isoDate(endMonth < startMonth ? year + 1 : year, endMonth, Number(match[3]));
      if (start && end) return { startDate: start, endDate: end, dateDisplay: display };
    }
    return null;
  }
  match = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s*,?\s*(20\d{2})/.exec(text);
  if (match && MONTHS[match[2].toLowerCase()]) {
    const start = isoDate(Number(match[3]), MONTHS[match[2].toLowerCase()], Number(match[1]));
    if (start) return { startDate: start, endDate: start, dateDisplay: display };
    return null;
  }
  match = /([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(20\d{2})/.exec(text);
  if (match && MONTHS[match[1].toLowerCase()]) {
    const start = isoDate(Number(match[3]), MONTHS[match[1].toLowerCase()], Number(match[2]));
    if (start) return { startDate: start, endDate: start, dateDisplay: display };
    return null;
  }
  match = /(\d{1,2})[/.](\d{1,2})[/.](20\d{2})/.exec(text);
  if (match) {
    const start = isoDate(Number(match[3]), Number(match[2]), Number(match[1]));
    if (start) {
      builder?.warn('Numeric dates were read day-first (06/12/2026 = 6 December). Check calendar events after import.');
      return { startDate: start, endDate: start, dateDisplay: display };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// PDF text lines
// ---------------------------------------------------------------------------

export interface ImportTextLine {
  text: string;
  page?: number;
}

const DESIGNATION_RE = /(professor|associate professor|assistant professor|lecturer|senior lecturer|head|coordinator|chairman|dean)/i;
const NAME_RE = /^((?:Prof\.|Dr\.|Mr\.|Mrs\.|Ms\.|Md\.|Mohammad|Muhammad)?\s*[A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){0,4})/;

function cleanEventTitle(line: string, dateText: string): string {
  return line
    .replace(dateText, ' ')
    .replace(/^[\d\s.)\-–—:]+/, '')
    .replace(/\s+/g, ' ')
    .replace(/^[-–—:]\s*/, '')
    .trim();
}

function parseTextLines(builder: PreviewBuilder, lines: ImportTextLine[]): void {
  let currentDay: DayOfWeek | null = null;
  let currentSection: string | null = null;
  let currentRoom: string | null = null;
  let currentRange: ParsedTimeRange | null = null;
  let mode: 'routine' | 'courses' | 'faculty' | 'calendar' | null = null;
  let semesterLabel: string | undefined;
  let timeColumns: ParsedTimeRange[] = [];

  for (const { text: rawLine, page } of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line || line.length < 3) continue;
    builder.learnContext(line);

    // Section headings switch the interpretation mode.
    if (/academic calendar/i.test(line)) { mode = 'calendar'; continue; }
    if (/advisor list|faculty (list|members|directory)|list of (teachers|faculty)/i.test(line)) { mode = 'faculty'; continue; }
    if (/course (list|offer|outline)|offered courses|registration package/i.test(line) && !extractCourseCode(line)) {
      if (mode !== 'faculty') mode = 'courses';
      continue;
    }
    if (/class routine|time ?table/i.test(line) && !extractCourseCode(line)) { mode = 'routine'; continue; }

    const semesterHeading = /^(\d+(?:st|nd|rd|th))\s*(semester)?\b/i.exec(line);
    if (semesterHeading && line.length < 40 && !extractCourseCode(line)) {
      semesterLabel = semesterHeading[1];
      continue;
    }

    // Day / section / room context headers.
    const dayOnly = parseDayOfWeek(line.replace(/[:\-–—]/g, ''));
    if (dayOnly && line.length < 24) { currentDay = dayOnly; continue; }
    const sectionHeader = /section\s*[:#-]?\s*(\d{1,2}[A-Za-z]?)\b/i.exec(line);
    if (sectionHeader && !extractCourseCode(line) && line.length < 60) {
      currentSection = normalizeSectionLabel(sectionHeader[1]) ?? currentSection;
      continue;
    }
    const roomHeader = /room\s*(?:no\.?|number)?\s*[:#-]?\s*([\w()/-]{1,16})/i.exec(line);
    if (roomHeader && !extractCourseCode(line) && line.length < 40) {
      currentRoom = roomHeader[1].toUpperCase();
      continue;
    }

    // A header line listing several slot times (matrix routine in PDF form).
    const rangesInLine = [...line.matchAll(/(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*[-–—]\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?/gi)]
      .map((m) => parseTimeRange(m[0]))
      .filter((r): r is ParsedTimeRange => r !== null);
    if (rangesInLine.length >= 3 && !extractCourseCode(line)) {
      timeColumns = rangesInLine;
      mode = 'routine';
      continue;
    }
    if (rangesInLine.length === 1 && !extractCourseCode(line) && line.length < 40) {
      currentRange = rangesInLine[0];
      continue;
    }

    const courseCode = extractCourseCode(line);
    const email = line.match(EMAIL_RE)?.[0];
    const phone = line.match(PHONE_RE)?.[0];

    // Calendar lines: a date plus an event title.
    if (mode === 'calendar' || (!courseCode && /\b(20\d{2})\b/.test(line) && parseDateRange(line))) {
      const dateMatch = /(\d{1,2}(?:st|nd|rd|th)?\s*(?:[A-Za-z]+\s*)?(?:-|–|—|to)\s*\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s*,?\s*20\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s*,?\s*20\d{2}|[A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?\s*,?\s*20\d{2}|\d{4}-\d{1,2}-\d{1,2})/.exec(line);
      if (dateMatch) {
        builder.rowsSeen += 1;
        const parsed = parseDateRange(dateMatch[0], builder);
        const title = cleanEventTitle(line, dateMatch[0]);
        if (parsed && title.length >= 3) {
          builder.addEvent({ title, ...parsed, sourcePage: page, raw: line });
        } else {
          builder.flag({ recordType: 'calendar_event', raw: line, reason: 'Calendar line could not be split into a date and event title confidently.', sourcePage: page });
        }
        continue;
      }
      if (mode === 'calendar' && !courseCode) continue;
      if (courseCode) mode = mode === 'calendar' ? 'courses' : mode;
    }

    // Faculty lines: name with initials / designation / contact details.
    const initialsInParens = /\(([A-Z]{2,4})\)/.exec(line);
    const nameMatch = NAME_RE.exec(line.replace(/^\d+[.)]\s*/, ''));
    const looksFaculty = (mode === 'faculty' || DESIGNATION_RE.test(line) || initialsInParens)
      && nameMatch && !courseCode
      && (initialsInParens || DESIGNATION_RE.test(line) || email || phone);
    if (looksFaculty && nameMatch) {
      builder.rowsSeen += 1;
      const fullName = nameMatch[1].replace(/\s+/g, ' ').trim();
      const initials = initialsInParens?.[1]
        ?? fullName.replace(/^(Prof\.|Dr\.|Mr\.|Mrs\.|Ms\.)\s*/i, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 4).toUpperCase();
      const designation = DESIGNATION_RE.exec(line)?.[0];
      const idRange = /(\d{8,}\s*[-–]\s*\d{8,})/.exec(line)?.[1]?.replace(/\s+/g, '');
      builder.addFaculty({
        fullName,
        initials,
        designation: designation ? designation.replace(/\b\w/g, (c) => c.toUpperCase()) : undefined,
        idRange,
        phone,
        email,
        sourcePage: page,
      });
      builder.rowsParsed += 1;
      continue;
    }

    if (!courseCode) continue;

    // Course catalogue lines: code + title (+ credits / prerequisites).
    const range = rangesInLine[0] ?? currentRange;
    const creditsMatch = /\b(\d+(?:\.\d+)?)\s*(?:credits?|cr\.?)\b/i.exec(line)
      ?? /\s(\d(?:\.\d)?)\s*$/.exec(line);
    const isRoutineLine = Boolean(rangesInLine[0] || currentDay || currentRoom || /\broom\b/i.test(line) || timeColumns.length > 0);
    if (!isRoutineLine && (mode === 'courses' || creditsMatch || line.length > courseCode.length + 8)) {
      builder.rowsSeen += 1;
      const afterCode = line.slice(line.toUpperCase().indexOf(courseCode.slice(0, 3)) );
      const title = afterCode
        .replace(COURSE_CODE_RE, ' ')
        .replace(/\b\d+(?:\.\d+)?\s*(?:credits?|cr\.?)\b/gi, ' ')
        .replace(/prereq(?:uisite)?s?\s*[:\-]?\s*[A-Z]{2,5}\s?\d{3,4}(?:\s*,\s*[A-Z]{2,5}\s?\d{3,4})*/gi, ' ')
        .replace(/^[\s\-–—:.)]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
      const prereqMatch = /prereq(?:uisite)?s?\s*[:\-]?\s*([A-Z]{2,5}\s?\d{3,4}(?:\s*,\s*[A-Z]{2,5}\s?\d{3,4})*)/i.exec(line);
      if (title.length >= 3) {
        builder.addCourse({
          code: courseCode,
          title,
          credits: creditsMatch ? parseCredits(creditsMatch[1]) : undefined,
          prerequisites: prereqMatch ? prereqMatch[1].replace(/\s+/g, ' ') : undefined,
          packageSemesterLabel: semesterLabel,
          sourcePage: page,
        });
        builder.rowsParsed += 1;
      } else {
        builder.flag({ recordType: 'course', raw: line, reason: 'Course code found but its title could not be read.', sourcePage: page });
      }
      continue;
    }

    // Routine lines. A matrix row may hold several class cells; split on
    // course-code boundaries and pair cells with the header time columns
    // only when the counts line up exactly.
    const dayInLine = /\b(Saturday|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Sat|Sun|Mon|Tue|Wed|Thu|Fri)\b/i.exec(line);
    const day = dayInLine ? parseDayOfWeek(dayInLine[1]) : currentDay;
    const roomInLine = /room\s*(?:no\.?)?\s*[:#-]?\s*([\w()/-]{1,16})/i.exec(line)?.[1]?.toUpperCase()
      ?? /\b(\d{3}(?:\(LAB(?:-EEE)?\))?|\d{3}-TB|B\d{3}|\(LAB\))\b/i.exec(line)?.[1]?.toUpperCase()
      ?? currentRoom;
    const codeMatches = [...line.matchAll(new RegExp(COURSE_CODE_RE.source, 'gi'))]
      .filter((m) => extractCourseCode(m[0]) !== null);
    if (codeMatches.length > 1 && timeColumns.length >= codeMatches.length) {
      codeMatches.forEach((match, idx) => {
        const start = match.index ?? 0;
        const end = idx + 1 < codeMatches.length ? (codeMatches[idx + 1].index ?? line.length) : line.length;
        const cell = line.slice(start, end);
        const parsed = parseRoutineCell(cell);
        builder.addSchedule({
          day,
          dayRaw: dayInLine?.[1],
          range: timeColumns[idx],
          courseCode: parsed.courseCode,
          sectionLabel: parsed.sectionLabel ?? currentSection,
          roomNumber: roomInLine,
          facultyInitials: parsed.facultyInitials,
          isLabHint: parsed.isLab,
          sourcePage: page,
          raw: line,
        });
      });
      continue;
    }

    const parsed = parseRoutineCell(line.replace(dayInLine?.[0] ?? '', ' '));
    builder.addSchedule({
      day,
      dayRaw: dayInLine?.[1],
      range,
      courseCode,
      sectionLabel: parsed.sectionLabel ?? currentSection,
      roomNumber: roomInLine,
      facultyInitials: parsed.facultyInitials,
      isLabHint: parsed.isLab,
      sourcePage: page,
      raw: line,
    });
  }
}

export function parsePdfLines(lines: ImportTextLine[], opts: ImportParseOptions, pageCount: number): ImportPreview {
  const builder = new PreviewBuilder(opts);
  builder.learnContext(opts.fileName);
  parseTextLines(builder, lines);
  return builder.finish(pageCount);
}

// ---------------------------------------------------------------------------
// File readers (lazy-loaded; admin-only code path)
// ---------------------------------------------------------------------------

export class ImportParseError extends Error {}

async function readExcelSheets(file: File): Promise<ImportSheet[]> {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  return workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<CellValue[]>(sheet, {
      header: 1,
      raw: true,
      defval: null,
      blankrows: false,
    });
    return { name, rows };
  });
}

async function readPdfLines(file: File): Promise<{ lines: ImportTextLine[]; pageCount: number }> {
  // Legacy build: widest browser support for the admin's device.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const workerUrl = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const lines: ImportTextLine[] = [];
  let totalChars = 0;
  for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    // Reconstruct visual lines: group text items by rounded y, sort by x.
    const byY = new Map<number, Array<{ x: number; str: string }>>();
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      totalChars += item.str.trim().length;
      const x = item.transform[4];
      const y = Math.round(item.transform[5] / 3) * 3;
      const bucket = byY.get(y) ?? [];
      bucket.push({ x, str: item.str });
      byY.set(y, bucket);
    }
    const sortedY = [...byY.keys()].sort((a, b) => b - a);
    for (const y of sortedY) {
      const parts = (byY.get(y) ?? []).sort((a, b) => a.x - b.x);
      const text = parts.map((p) => p.str).join(' ').replace(/\s+/g, ' ').trim();
      if (text) lines.push({ text, page: pageNum });
    }
  }
  if (totalChars < 40) {
    throw new ImportParseError(
      'This PDF has no readable text layer. It looks like a scanned image, so the website cannot parse it automatically. '
      + 'Please upload the original Excel file, or a PDF exported from Word/Excel (not a photo/scan).',
    );
  }
  return { lines, pageCount: doc.numPages };
}

/**
 * Parse an uploaded routine / registration-package file into an import
 * preview. Nothing is written anywhere; the admin reviews the preview first.
 */
export async function parseImportFile(
  file: File,
  opts: Omit<ImportParseOptions, 'fileName'>,
): Promise<ImportPreview> {
  const fullOpts: ImportParseOptions = { ...opts, fileName: file.name };
  const lower = file.name.toLowerCase();
  let preview: ImportPreview;
  if (/\.(xlsx|xls|csv)$/.test(lower)) {
    const sheets = await readExcelSheets(file);
    if (sheets.every((s) => s.rows.length === 0)) {
      throw new ImportParseError('That spreadsheet appears to be empty. Please check the file and try again.');
    }
    preview = parseExcelSheets(sheets, fullOpts);
  } else if (lower.endsWith('.pdf')) {
    const { lines, pageCount } = await readPdfLines(file);
    preview = parsePdfLines(lines, fullOpts, pageCount);
  } else {
    throw new ImportParseError('Unsupported file type. Please upload an Excel (.xlsx, .xls, .csv) or PDF file.');
  }
  const total = preview.schedules.length + preview.courses.length + preview.faculty.length
    + preview.events.length + preview.flagged.length;
  if (total === 0) {
    throw new ImportParseError(
      'No routine, course, faculty, or calendar records could be recognized in this file. '
      + 'Check that it is the class routine or registration package, with clear day/time/course columns or readable text.',
    );
  }
  return preview;
}

/** Counts shown in the admin preview summary. */
export function previewCounts(preview: ImportPreview): Array<{ label: string; count: number }> {
  return [
    { label: 'Class entries', count: preview.schedules.length },
    { label: 'Sections', count: preview.sections.length },
    { label: 'Courses', count: preview.courses.length },
    { label: 'Faculty', count: preview.faculty.length },
    { label: 'Rooms', count: preview.rooms.length },
    { label: 'Calendar events', count: preview.events.length },
    { label: 'Needs review', count: preview.flagged.length },
  ].filter((entry) => entry.count > 0);
}
