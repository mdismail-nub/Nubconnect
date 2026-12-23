import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidEmail,
  isValidDateString,
  validateTimeRange,
  isDateTimeInPast,
  detectScheduleConflict,
} from './validation';
import {
  evaluateRoomAvailability,
  checkReservationOverlap,
  validateAvailabilitySearch,
} from './availability';
import {
  sortSectionLabels,
  filterSchedules,
  getDailyRoutineChronological,
} from './routine';
import {
  filterAcademicEvents,
  getUpcomingEvents,
  buildMonthCalendarGrid,
  findConflictingCalendarEvents,
} from './calendar';
import { filterFacultyDirectory, toPublicSafeFaculty } from './faculty';
import type {
  AcademicEvent,
  ClassSchedule,
  FacultyPublic,
  Room,
  RoomReservation,
} from '../types/academic';

test('validation helpers validate email, date, time ranges, and past checks', () => {
  assert.equal(isValidEmail('student@nub.ac.bd'), true);
  assert.equal(isValidEmail('invalid-email'), false);

  assert.equal(isValidDateString('2027-01-09'), true);
  assert.equal(isValidDateString('2027-02-30'), false);

  const okRange = validateTimeRange('09:30', '10:50');
  assert.equal(okRange.valid, true);
  assert.equal(okRange.startMinutes, 570);
  assert.equal(okRange.endMinutes, 650);

  const badRange = validateTimeRange('11:00', '10:50');
  assert.equal(badRange.valid, false);

  const now = new Date(2026, 11, 18, 10, 0, 0);
  assert.equal(isDateTimeInPast('2026-12-17', '12:00', now), true);
  assert.equal(isDateTimeInPast('2026-12-19', '09:30', now), false);
});

test('routine filtering, section sorting, and chronological daily sorting', () => {
  assert.deepEqual(sortSectionLabels(['10H', '2A', '5B', '1A', '10A']), [
    '1A',
    '2A',
    '5B',
    '10A',
    '10H',
  ]);

  const schedules: ClassSchedule[] = [
    {
      id: 's1',
      departmentId: 'cse',
      semesterId: 'spring-2027',
      sectionLabel: '5B',
      courseCode: 'CSE2215',
      courseTitle: 'Digital Logic Design',
      isLab: false,
      facultyInitials: 'NHQ',
      roomId: '404',
      roomNumber: '404',
      dayOfWeek: 'SATURDAY',
      slotIndex: 2,
      startTime: '09:30',
      endTime: '10:50',
      timeLabel: '9:30 AM - 10:50 AM',
      isPublished: true,
      verificationStatus: 'verified',
    },
    {
      id: 's2',
      departmentId: 'cse',
      semesterId: 'spring-2027',
      sectionLabel: '5B',
      courseCode: 'CSE2109',
      courseTitle: 'Electronic Engineering',
      isLab: false,
      facultyInitials: 'MTM',
      roomId: '704',
      roomNumber: '704',
      dayOfWeek: 'SATURDAY',
      slotIndex: 3,
      startTime: '11:00',
      endTime: '12:20',
      timeLabel: '11:00 AM - 12:20 PM',
      isPublished: true,
      verificationStatus: 'verified',
    },
    {
      id: 's3',
      departmentId: 'cse',
      semesterId: 'spring-2027',
      sectionLabel: '5B',
      courseCode: 'CSE9999',
      isLab: false,
      roomId: '405',
      roomNumber: '405',
      dayOfWeek: 'SATURDAY',
      slotIndex: 4,
      startTime: '13:00',
      endTime: '14:20',
      timeLabel: '1:00 PM - 2:20 PM',
      isPublished: false,
      verificationStatus: 'pending',
    },
  ];

  const published5B = filterSchedules(schedules, {
    departmentId: 'cse',
    semesterId: 'spring-2027',
    sectionLabel: '5B',
  });
  assert.equal(published5B.length, 2);

  const sat = getDailyRoutineChronological([...published5B].reverse(), 'SATURDAY');
  assert.deepEqual(
    sat.map((c) => c.courseCode),
    ['CSE2215', 'CSE2109'],
  );

  const conflict = detectScheduleConflict(
    {
      id: 's-new',
      semesterId: 'spring-2027',
      dayOfWeek: 'SATURDAY',
      slotIndex: 2,
      roomId: '404',
      sectionLabel: '5A',
      facultyInitials: 'MUN',
    },
    schedules,
  );
  assert.ok(conflict && conflict.includes('Room 404'));
});

test('faculty search by name or initials and PII isolation', () => {
  const list: FacultyPublic[] = [
    {
      id: 'f1',
      departmentId: 'cse',
      fullName: 'Sanjida Akter',
      initials: 'SAK',
      publicContactVisible: false,
      publicPhone: '01682931331',
      advisorContext: 'ID_HOLDER_41',
      verificationStatus: 'verified',
      isActive: true,
    },
    {
      id: 'f2',
      departmentId: 'cse',
      fullName: 'Md. Tahsin Rahman, Zisan',
      initials: 'MTR',
      publicContactVisible: false,
      advisorContext: 'ID_HOLDER_41',
      verificationStatus: 'verified',
      isActive: true,
    },
    {
      id: 'f3',
      departmentId: 'cse',
      fullName: 'Inactive Record',
      initials: 'XXX',
      publicContactVisible: false,
      advisorContext: 'ADMIN_ADDED',
      verificationStatus: 'pending',
      isActive: false,
    },
  ];

  const byInitial = filterFacultyDirectory(list, { search: 'mtr', departmentId: 'cse' });
  assert.equal(byInitial.length, 1);
  assert.equal(byInitial[0].fullName, 'Md. Tahsin Rahman, Zisan');

  const safe = toPublicSafeFaculty(list[0]);
  assert.equal(safe.publicPhone, undefined);
});

test('calendar date handling, filtering, and conflict detection', () => {
  const events: AcademicEvent[] = [
    {
      id: 'e1',
      departmentId: 'cse',
      semesterId: 'spring-2027',
      title: 'Commencement of Classes (ID Holder-41)',
      category: 'academic_activity',
      startDate: '2027-01-09',
      endDate: '2027-01-09',
      dateDisplay: '09 January 2027',
      sourceContext: 'ID_HOLDER_41',
      hasConflict: true,
      conflictGroup: 'commencement_spring_2027',
      isPublished: false,
      verificationStatus: 'conflict_pending',
    },
    {
      id: 'e2',
      departmentId: 'cse',
      semesterId: 'spring-2027',
      title: 'Midterm Examinations',
      category: 'examination',
      startDate: '2027-02-20',
      endDate: '2027-03-01',
      dateDisplay: '20 February 2027 - 01 March 2027',
      sourceContext: 'BOTH',
      hasConflict: false,
      isPublished: true,
      verificationStatus: 'verified',
    },
  ];

  const publicEvents = filterAcademicEvents(events, { category: 'all' });
  assert.equal(publicEvents.length, 1);
  assert.equal(publicEvents[0].id, 'e2');

  const conflicts = findConflictingCalendarEvents(events);
  assert.equal(conflicts.length, 1);

  const upcoming = getUpcomingEvents(events, '2027-01-01', 5);
  assert.equal(upcoming.length, 1);

  const grid = buildMonthCalendarGrid(2027, 0); // Jan 2027
  assert.equal(grid.filter(Boolean).length, 31);
});

test('room availability engine never assumes empty routine slot means available and blocks overlaps', () => {
  const unconfirmedRoom: Room = {
    id: '401',
    roomNumber: '401',
    roomType: 'Classroom',
    verifiedCapacity: null,
    capacityVerified: false,
    availabilityConfirmed: false,
    isActive: true,
  };

  const confirmedRoom: Room = {
    id: '402',
    roomNumber: '402',
    roomType: 'Classroom',
    verifiedCapacity: 50,
    capacityVerified: true,
    availabilityConfirmed: true,
    isActive: true,
  };

  const schedules: ClassSchedule[] = [
    {
      id: 'sched-1',
      departmentId: 'cse',
      semesterId: 'spring-2027',
      sectionLabel: '5A',
      courseCode: 'CSE2215',
      isLab: false,
      roomId: '402',
      roomNumber: '402',
      dayOfWeek: 'SATURDAY',
      slotIndex: 2,
      startTime: '09:30',
      endTime: '10:50',
      timeLabel: '9:30 AM - 10:50 AM',
      isPublished: true,
      verificationStatus: 'verified',
    },
  ];

  const reservations: RoomReservation[] = [
    {
      id: 'res-1',
      roomId: '402',
      roomNumber: '402',
      date: '2027-01-16', // Saturday
      startTime: '14:30',
      endTime: '16:00',
      startMinutes: 14 * 60 + 30,
      endMinutes: 16 * 60,
      reservationType: 'meeting',
      publicLabel: 'Department Faculty Meeting',
      status: 'approved',
    },
  ];

  const now = new Date(2027, 0, 1, 8, 0, 0);

  // Unconfirmed room with empty slot -> "availability_not_confirmed"
  const unconfirmedRes = evaluateRoomAvailability(
    unconfirmedRoom,
    { date: '2027-01-16', startTime: '08:00', endTime: '09:20', expectedParticipants: 20, now },
    schedules,
    reservations,
  );
  assert.equal(unconfirmedRes.status, 'availability_not_confirmed');

  // Confirmed room during class schedule -> "occupied"
  const classConflict = evaluateRoomAvailability(
    confirmedRoom,
    { date: '2027-01-16', startTime: '10:00', endTime: '11:00', expectedParticipants: 20, now },
    schedules,
    reservations,
  );
  assert.equal(classConflict.status, 'occupied');

  // Confirmed room during approved reservation -> "occupied"
  const resConflict = evaluateRoomAvailability(
    confirmedRoom,
    { date: '2027-01-16', startTime: '15:00', endTime: '16:30', expectedParticipants: 20, now },
    schedules,
    reservations,
  );
  assert.equal(resConflict.status, 'occupied');

  // Confirmed room exceeding capacity -> "capacity_exceeded"
  const capFail = evaluateRoomAvailability(
    confirmedRoom,
    { date: '2027-01-16', startTime: '08:00', endTime: '09:20', expectedParticipants: 65, now },
    schedules,
    reservations,
  );
  assert.equal(capFail.status, 'capacity_exceeded');

  // Confirmed room truly free -> "available"
  const ok = evaluateRoomAvailability(
    confirmedRoom,
    { date: '2027-01-16', startTime: '08:00', endTime: '09:20', expectedParticipants: 40, now },
    schedules,
    reservations,
  );
  assert.equal(ok.status, 'available');

  // Overlap check for booking approval
  const overlap = checkReservationOverlap(
    { roomId: '402', date: '2027-01-16', startMinutes: 15 * 60, endMinutes: 16 * 60 + 30 },
    reservations,
  );
  assert.equal(overlap.overlaps, true);

  // Past search validation
  const pastCheck = validateAvailabilitySearch({
    date: '2026-01-01',
    startTime: '09:00',
    endTime: '10:00',
    expectedParticipants: 10,
    now,
  });
  assert.equal(pastCheck.valid, false);
});

import { FACULTY_PUBLIC_SEED, FACULTY_PRIVATE_SEED } from '../data/facultySeed';
import { ACADEMIC_EVENTS_SEED } from '../data/calendarSeed';
import { CLASS_SCHEDULES_SEED, SECTIONS_SEED } from '../data/routineSeed';
import { ROOMS_SEED } from '../data/catalogSeed';

test('extracted PDF seed data preserves integrity, PII isolation, and conflicts', () => {
  const id41Count = FACULTY_PUBLIC_SEED.filter((f) => f.advisorContext === 'ID_HOLDER_41').length;
  const id42Count = FACULTY_PUBLIC_SEED.filter((f) => f.advisorContext === 'PROGRAM_ID_42').length;
  assert.equal(id41Count, 31);
  assert.equal(id42Count, 31); // 29 advisors + Head + Coordinator
  assert.equal(FACULTY_PRIVATE_SEED.length, 60);
  assert.equal(FACULTY_PUBLIC_SEED.every((f) => f.publicContactVisible === false && !f.publicPhone), true);

  const conflicts = findConflictingCalendarEvents(ACADEMIC_EVENTS_SEED);
  assert.equal(conflicts.length, 2);
  assert.equal(conflicts.every((c) => c.isPublished === false), true);

  const days = new Set(CLASS_SCHEDULES_SEED.map((s) => s.dayOfWeek));
  assert.equal(days.size, 6);
  assert.ok(SECTIONS_SEED.some((s) => s.label === '5B'));
  assert.ok(SECTIONS_SEED.some((s) => s.label === '2A'));
  assert.ok(SECTIONS_SEED.some((s) => s.label === '10H'));

  assert.equal(ROOMS_SEED.every((r) => r.availabilityConfirmed === false && r.capacityVerified === false), true);
});

import {
  buildPersonalRoutine,
  groupCoursesBySemester,
  parseSectionLabel,
  sectionsForCourse,
  semesterOrdinal,
} from './personalRoutine';
import type { Course, SelectedCourse } from '../types/academic';

function makeSchedule(overrides: Partial<ClassSchedule>): ClassSchedule {
  return {
    id: 'sched-1',
    departmentId: 'cse',
    semesterId: 'spring-2027',
    sectionLabel: '6B',
    courseCode: 'CSE2319',
    isLab: false,
    roomId: 'room-401',
    roomNumber: '401',
    dayOfWeek: 'SATURDAY',
    slotIndex: 3,
    startTime: '11:00',
    endTime: '12:20',
    timeLabel: '11:00 AM - 12:20 PM',
    isPublished: true,
    verificationStatus: 'verified',
    ...overrides,
  };
}

test('personalized routine keeps conflicting classes and reports the overlap', () => {
  const schedules = [
    makeSchedule({ id: 'a', courseCode: 'CSE2319', sectionLabel: '6B' }),
    makeSchedule({ id: 'b', courseCode: 'CSE3170', sectionLabel: '7C', roomNumber: '415' }),
    makeSchedule({
      id: 'c',
      courseCode: 'MATH2103',
      sectionLabel: '5B',
      dayOfWeek: 'SUNDAY',
      slotIndex: 2,
      startTime: '09:30',
      endTime: '10:50',
      timeLabel: '9:30 AM - 10:50 AM',
    }),
    // Unpublished entry must never enter a personalized routine.
    makeSchedule({ id: 'd', courseCode: 'CSE2319', sectionLabel: '6B', isPublished: false }),
  ];
  const selections: SelectedCourse[] = [
    { courseId: 'c1', courseCode: 'CSE 2319', displayCode: 'CSE 2319', sectionLabel: '6B' },
    { courseId: 'c2', courseCode: 'CSE3170', displayCode: 'CSE 3170', sectionLabel: '7C' },
    { courseId: 'c3', courseCode: 'MATH2103', displayCode: 'MATH 2103', sectionLabel: '5B' },
    { courseId: 'c4', courseCode: 'CSE9999', displayCode: 'CSE 9999', sectionLabel: '6B' },
  ];

  const routine = buildPersonalRoutine(schedules, selections);
  // Both overlapping Saturday classes stay in the routine.
  assert.equal(routine.entries.length, 3);
  assert.equal(routine.conflicts.length, 1);
  assert.equal(routine.conflicts[0].dayOfWeek, 'SATURDAY');
  assert.deepEqual([...routine.conflictingScheduleIds].sort(), ['a', 'b']);
  // Course with no published entry in the chosen section is reported, not dropped silently.
  assert.equal(routine.unmatched.length, 1);
  assert.equal(routine.unmatched[0].courseCode, 'CSE9999');

  const sections = sectionsForCourse(schedules, 'CSE 2319');
  assert.deepEqual(sections.map((s) => s.sectionLabel), ['6B']);
});

test('section labels and course semester grouping follow the open-credit model', () => {
  assert.deepEqual(parseSectionLabel('6B'), { semester: 6, letter: 'B' });
  assert.deepEqual(parseSectionLabel('10H'), { semester: 10, letter: 'H' });
  assert.equal(parseSectionLabel('Special'), null);
  assert.equal(semesterOrdinal(1), '1st');
  assert.equal(semesterOrdinal(6), '6th');
  assert.equal(semesterOrdinal(11), '11th');

  const course = (code: string, label: string): Course => ({
    id: `course-${code}`,
    departmentId: 'cse',
    semesterId: 'spring-2027',
    code,
    displayCode: code,
    packageContext: 'ID_HOLDER_41',
    packageSemesterLabel: label,
    isLab: false,
    verificationStatus: 'verified',
  });
  const groups = groupCoursesBySemester([course('CSE3170', '7th'), course('CSE2319', '6th')]);
  assert.deepEqual(groups.map((g) => g.semesterLabel), ['6th', '7th']);
});
import { buildImagePdf } from './pdf';

test('timetable PDF export produces a valid portrait document structure', () => {
  // Minimal JPEG-like payload; the writer embeds bytes verbatim (DCTDecode).
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdf = buildImagePdf(jpeg, 2160, 2400, 'Class Routine (Section 6B)');
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('/MediaBox [0 0 595 842]')); // A4 portrait
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.ok(text.includes('startxref'));
});

import {
  parseDateRange,
  parseExcelSheets,
  parseImportFile,
  parsePdfLines,
  parseRoutineCell,
  normalizeSectionLabel,
  parseTimeRange,
  slotIndexForRange,
} from './importParser';

const importOpts = {
  departmentId: 'cse',
  departmentCode: 'CSE',
  fallbackSemesterId: 'spring-2027',
  fallbackSemesterName: 'Spring 2027',
  knownFacultyByInitials: { MUN: { id: 'fac-id_holder_41-mun', fullName: 'Moinuddin' } },
  knownCourseByCode: { CSE2215: { id: 'course-id_holder_41-cse2215-3', title: 'Digital Logic Design', isLab: false } },
};

test('import parser reads time ranges, sections, and routine cells', () => {
  assert.deepEqual(parseTimeRange('11:00 AM - 12:20 PM'), {
    startTime: '11:00', endTime: '12:20', startMinutes: 660, endMinutes: 740,
    timeLabel: '11:00 AM - 12:20 PM',
  });
  assert.equal(parseTimeRange('11.00-12.20')?.timeLabel, '11:00 AM - 12:20 PM');
  assert.equal(parseTimeRange('1:00 - 2:20 PM')?.startTime, '13:00');
  assert.equal(parseTimeRange('9:30 to 10:50')?.endTime, '10:50');
  assert.equal(parseTimeRange('not a time'), null);
  assert.equal(slotIndexForRange(parseTimeRange('11:00 AM - 12:20 PM')!), 3);
  assert.equal(slotIndexForRange(parseTimeRange('6:30 PM - 7:50 PM')!), null);
  assert.equal(normalizeSectionLabel('Section 5A'), '5A');
  assert.equal(normalizeSectionLabel('10h'), '10H');
  assert.equal(normalizeSectionLabel('hello'), null);
  assert.deepEqual(parseRoutineCell('CSE2215 (5A) MUN'), {
    courseCode: 'CSE2215', sectionLabel: '5A', facultyInitials: 'MUN', isLab: false,
  });
  assert.equal(parseRoutineCell('CSE 3272 Lab 8C SAD').isLab, true);
});

test('import parser parses an Excel routine grid with merged title rows', () => {
  const preview = parseExcelSheets([
    {
      name: 'Routine',
      rows: [
        ['Northern University Bangladesh'],
        ['Department of Computer Science and Engineering'],
        ['Class Routine, Spring 2027'],
        ['Day', 'Time', 'Course Code', 'Course Title', 'Section', 'Room', 'Faculty'],
        ['Saturday', '9:30 AM - 10:50 AM', 'CSE2215', 'Digital Logic Design', '5A', '402', 'MUN'],
        ['Saturday', '11.00-12.20', 'CSE2111', 'Data Structure', '3D', '402', 'SHK'],
        ['', '1:00 - 2:20 PM', 'CSE2317', '', '6B', '402', 'NN'],
        ['Sunday', '2:30 PM - 3:50 PM', 'CSE3272', 'Compiler Lab', '8C', '408(LAB)', 'SAD'],
        ['Friday', '9:30 AM - 10:50 AM', 'CSE1102', '', '2A', '405', 'RUM'],
        ['Monday', 'whenever', 'CSE1307', '', '4A', '418', 'MNC'],
      ],
    },
  ], { ...importOpts, kind: 'routine', fileName: 'routine.xlsx' });

  assert.equal(preview.schedules.length, 4);
  const first = preview.schedules[0];
  assert.equal(first.dayOfWeek, 'SATURDAY');
  assert.equal(first.slotIndex, 2);
  assert.equal(first.sectionLabel, '5A');
  assert.equal(first.roomId, 'room-402');
  assert.equal(first.facultyName, 'Moinuddin');
  assert.equal(first.courseTitle, 'Digital Logic Design');
  assert.equal(first.isPublished, true);
  // Day carries down to the blank-day row.
  assert.equal(preview.schedules[2].dayOfWeek, 'SATURDAY');
  assert.equal(preview.schedules[2].startTime, '13:00');
  // Lab room type inferred, capacity never invented.
  const lab = preview.rooms.find((r) => r.roomNumber === '408(LAB)');
  assert.equal(lab?.roomType, 'Computer Lab');
  assert.equal(lab?.verifiedCapacity, null);
  assert.equal(lab?.capacityVerified, false);
  // Friday + unreadable time are flagged, never guessed into the routine.
  assert.equal(preview.flagged.length, 2);
  assert.ok(preview.flagged.every((f) => f.verificationStatus === 'pending'));
  assert.deepEqual(
    preview.sections.map((s) => s.label).sort(),
    ['3D', '5A', '6B', '8C'],
  );
  assert.equal(preview.semesters[0].id, 'spring-2027');
  assert.equal(preview.semesters[0].routinePublished, true);
});

test('import parser is deterministic so re-uploads merge instead of duplicating', () => {
  const sheets = [{
    name: '5A',
    rows: [
      ['Day', 'Time', 'Course', 'Room', 'Teacher'],
      ['Saturday', '9:30 AM - 10:50 AM', 'CSE2215', '402', 'MUN'],
      ['Saturday', '9:30 AM - 10:50 AM', 'CSE2215', '402', 'MUN'],
    ],
  }];
  const a = parseExcelSheets(sheets, { ...importOpts, kind: 'routine', fileName: 'r.xlsx' });
  const b = parseExcelSheets(sheets, { ...importOpts, kind: 'routine', fileName: 'r.xlsx' });
  assert.equal(a.schedules.length, 1); // exact duplicate row collapsed
  assert.equal(a.schedules[0].id, b.schedules[0].id);
  assert.equal(a.schedules[0].sectionLabel, '5A'); // section from sheet name
  assert.equal(a.dataSource.id, b.dataSource.id);
});

test('import parser parses a matrix routine sheet (times across, rooms down)', () => {
  const preview = parseExcelSheets([
    {
      name: 'Saturday',
      rows: [
        ['Class Routine Spring 2027'],
        ['Room', '9:30 AM - 10:50 AM', '11:00 AM - 12:20 PM'],
        ['402', 'CSE2215 (5A) MUN', 'CSE2111 (3D) SHK'],
        ['403', '', 'ENG1203 (3B) MLK'],
      ],
    },
  ], { ...importOpts, kind: 'routine', fileName: 'matrix.xlsx' });
  assert.equal(preview.schedules.length, 3);
  assert.ok(preview.schedules.every((s) => s.dayOfWeek === 'SATURDAY'));
  assert.equal(preview.schedules[1].slotIndex, 3);
  assert.equal(preview.schedules[2].roomNumber, '403');
});

test('import parser parses registration-package Excel sheets', () => {
  const preview = parseExcelSheets([
    {
      name: 'Courses',
      rows: [
        ['Registration Package Spring 2027, Program ID Code 42'],
        ['Course Code', 'Course Title', 'Credits', 'Prerequisites', 'Semester'],
        ['CSE 2319', 'Database Management System', 3, 'CSE2111, CSE2263', '6th'],
        ['CSE 2367', 'Database Management Systems Lab Work', 1, '', '6th'],
      ],
    },
    {
      name: 'Advisors',
      rows: [
        ['Name', 'Initials', 'Designation', 'Phone', 'Email', 'ID Range'],
        ['Moinuddin', 'MUN', 'Lecturer', '01621556319', 'moinuddin733@gmail.com', '41230301863-41230301967'],
      ],
    },
    {
      name: 'Calendar',
      rows: [
        ['Date', 'Event'],
        ['06 December 2026', 'Online Registration Spring 2027 Begins'],
        ['08-10 January 2027', 'Commencement of Classes'],
      ],
    },
  ], { ...importOpts, kind: 'registration', fileName: 'package.xlsx' });

  assert.equal(preview.courses.length, 2);
  assert.equal(preview.courses[0].code, 'CSE2319');
  assert.equal(preview.courses[0].credits, 3);
  assert.equal(preview.courses[0].prerequisites, 'CSE2111, CSE2263');
  assert.equal(preview.courses[0].packageContext, 'PROGRAM_ID_42');
  assert.equal(preview.courses[1].isLab, true);
  assert.equal(preview.faculty.length, 1);
  assert.equal(preview.faculty[0].id, 'fac-program_id_42-mun');
  // Contacts stay private, never publicly visible from an import.
  assert.equal(preview.faculty[0].publicContactVisible, false);
  assert.equal(preview.facultyPrivate[0].personalPhone, '01621556319');
  assert.equal(preview.events.length, 2);
  assert.equal(preview.events[0].startDate, '2026-12-06');
  assert.equal(preview.events[0].category, 'registration');
  assert.equal(preview.events[1].startDate, '2027-01-08');
  assert.equal(preview.events[1].endDate, '2027-01-10');
});

test('import parser parses PDF text lines for routine and package', () => {
  const routine = parsePdfLines([
    { text: 'Northern University Bangladesh', page: 1 },
    { text: 'Class Routine Spring 2027', page: 1 },
    { text: 'Saturday', page: 1 },
    { text: '9:30 AM - 10:50 AM CSE2215 5A Room 402 MUN', page: 1 },
    { text: '11:00 AM - 12:20 PM CSE2111 3D Room 402 SHK', page: 1 },
    { text: 'Section 6B', page: 2 },
    { text: 'Sunday 1:00 PM - 2:20 PM CSE2317 Room 404 NN', page: 2 },
  ], { ...importOpts, kind: 'routine', fileName: 'routine.pdf' }, 2);
  assert.equal(routine.schedules.length, 3);
  assert.equal(routine.schedules[0].facultyName, 'Moinuddin');
  assert.equal(routine.schedules[2].sectionLabel, '6B');
  assert.equal(routine.schedules[2].dayOfWeek, 'SUNDAY');

  const pkg = parsePdfLines([
    { text: 'CSE Registration Package Spring 2027', page: 1 },
    { text: 'Academic Calendar', page: 3 },
    { text: '06 December 2026 Online Registration Begins', page: 3 },
    { text: '22 December 2026 Last Date of Registration with Fine', page: 3 },
    { text: '6th Semester', page: 5 },
    { text: 'CSE 2319 Database Management System 3 credits', page: 5 },
    { text: 'Advisor List', page: 8 },
    { text: 'Moinuddin (MUN) Lecturer 01621556319 moinuddin733@gmail.com', page: 8 },
  ], { ...importOpts, kind: 'registration', fileName: 'package.pdf' }, 14);
  assert.equal(pkg.events.length, 2);
  assert.equal(pkg.events[1].category, 'deadline');
  assert.equal(pkg.courses.length, 1);
  assert.equal(pkg.courses[0].title, 'Database Management System');
  assert.equal(pkg.courses[0].credits, 3);
  assert.equal(pkg.courses[0].packageSemesterLabel, '6th');
  assert.equal(pkg.faculty.length, 1);
  assert.equal(pkg.faculty[0].initials, 'MUN');
  assert.equal(pkg.facultyPrivate[0].personalEmail, 'moinuddin733@gmail.com');
});

test('import parser flags uncertain classes instead of publishing guesses', () => {
  const preview = parseExcelSheets([
    {
      name: 'Routine',
      rows: [
        ['Day', 'Time', 'Course Code', 'Section', 'Room', 'Faculty'],
        ['Saturday', '9:30 AM - 10:50 AM', 'HUM1301', '4C', '415', ''],
        ['Saturday', '9:30 AM - 10:50 AM', 'CSE2215', '5A', '402', 'MUN'],
        ['Saturday', '9:30 AM - 10:50 AM', 'CSE2111', '5A', '403', 'SHK'],
      ],
    },
  ], { ...importOpts, kind: 'routine', fileName: 'routine.xlsx' });
  const noFaculty = preview.schedules.find((s) => s.courseCode === 'HUM 1301');
  assert.equal(noFaculty?.isPublished, false);
  assert.equal(noFaculty?.verificationStatus, 'flagged');
  // Same section/day/slot clash is held for review.
  const clash = preview.schedules.find((s) => s.courseCode === 'CSE 2111');
  assert.equal(clash?.isPublished, false);
  assert.ok(preview.flagged.length >= 2);
  assert.ok(preview.warnings.length >= 0);
});

test('import date parsing handles ranges and rejects impossible dates', () => {
  assert.deepEqual(parseDateRange('06 December 2026'), {
    startDate: '2026-12-06', endDate: '2026-12-06', dateDisplay: '06 December 2026',
  });
  assert.equal(parseDateRange('December 6, 2026')?.startDate, '2026-12-06');
  assert.equal(parseDateRange('30 February 2027'), null);
  assert.equal(parseDateRange('sometime soon'), null);
});

test('import parser reads a generated .xlsx file end to end', async () => {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Class Routine Spring 2027'],
    ['Day', 'Time', 'Course Code', 'Section', 'Room', 'Faculty'],
    ['Saturday', '9:30 AM - 10:50 AM', 'CSE2215', '5A', '402', 'MUN'],
    ['Sunday', '11:00 AM - 12:20 PM', 'CSE2111', '3D', '403', 'SHK'],
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Routine');
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const file = new File([buffer], 'routine-spring-2027.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const preview = await parseImportFile(file, { ...importOpts, kind: 'routine' });
  assert.equal(preview.schedules.length, 2);
  assert.equal(preview.stats.units, 1);
  assert.equal(preview.dataSource.pageCount, 1);
});

import { isSuperAdmin, resolveUserRole, BOOTSTRAP_ADMIN_EMAIL } from './roles';

test('single super admin: only verified md email is admin', () => {
  assert.equal(isSuperAdmin({ email: BOOTSTRAP_ADMIN_EMAIL, emailVerified: true }), true);
  assert.equal(resolveUserRole({ email: BOOTSTRAP_ADMIN_EMAIL, emailVerified: true }), 'admin');
  // Another account is a student even if a stored profile claims admin:
  // role resolution never reads the stored role.
  assert.equal(isSuperAdmin({ email: 'student@example.com', emailVerified: true }), false);
  assert.equal(resolveUserRole({ email: 'student@example.com', emailVerified: true }), 'student');
  // Unverified super-admin email is not admin.
  assert.equal(isSuperAdmin({ email: BOOTSTRAP_ADMIN_EMAIL, emailVerified: false }), false);
  assert.equal(resolveUserRole({ email: BOOTSTRAP_ADMIN_EMAIL, emailVerified: false }), 'student');
  assert.equal(resolveUserRole(null), 'student');
  assert.equal(resolveUserRole(undefined), 'student');
});

import { preserveExistingOwnership } from './importMerge';
import { prepareSyncDoc, SYNC_FIELD_ALLOWLISTS } from './syncPrepare';

test('import parser never flips department on later EEE/BBA mentions', () => {
  const preview = parsePdfLines([
    { text: 'Northern University Bangladesh', page: 1 },
    { text: 'Department of Computer Science and Engineering', page: 1 },
    { text: 'CSE Registration Package Spring 2027', page: 1 },
    { text: 'Class Routine Spring 2027', page: 1 },
    { text: 'Saturday', page: 1 },
    { text: '9:30 AM - 10:50 AM CSE2215 5A Room 402 MUN', page: 1 },
    // Incidental cross-department mentions, as in a real package: these
    // previously flipped the context to eee/bba mid-parse.
    { text: 'EEE students follow the EEE registration package for their semester courses', page: 2 },
    { text: 'BBA department routine is published separately for the semester', page: 2 },
    { text: 'Department of Electrical and Electronic Engineering', page: 2 },
    { text: 'Sunday', page: 2 },
    { text: '11:00 AM - 12:20 PM CSE2111 3D Room 402 SHK', page: 2 },
  ], { ...importOpts, kind: 'registration', fileName: 'registration-package.pdf' }, 2);

  assert.equal(preview.schedules.length, 2);
  assert.equal(preview.semesters.length, 1);
  assert.equal(preview.semesters[0].id, 'spring-2027');
  assert.equal(preview.semesters[0].departmentId, 'cse');
  assert.ok(preview.sections.length > 0);
  assert.ok(preview.sections.every((s) => s.departmentId === 'cse'));
  assert.ok(preview.schedules.every((s) => s.departmentId === 'cse'));
  assert.deepEqual(preview.departments.map((d) => d.id), ['cse']);
  // Conflicting mentions are surfaced, naming both departments.
  assert.ok(preview.warnings.some((w) => w.includes('EEE') && w.includes('CSE')));
  assert.ok(preview.warnings.some((w) => w.includes('BBA') && w.includes('CSE')));
});

test('import merge protection keeps existing semester/section ownership', () => {
  const semester = preserveExistingOwnership(
    'semesters', 'spring-2027',
    { id: 'spring-2027', departmentId: 'eee', name: 'Spring 2027' },
    { id: 'spring-2027', departmentId: 'cse', name: 'Spring 2027' },
  );
  assert.equal(semester.data.departmentId, 'cse');
  assert.equal(semester.warnings.length, 1);
  assert.ok(semester.warnings[0].includes('eee') && semester.warnings[0].includes('cse'));

  const section = preserveExistingOwnership(
    'sections', 'sec-5a',
    { id: 'sec-5a', departmentId: 'eee', semesterId: 'fall-2027' },
    { id: 'sec-5a', departmentId: 'cse', semesterId: 'spring-2027' },
  );
  assert.equal(section.data.departmentId, 'cse');
  assert.equal(section.data.semesterId, 'spring-2027');
  assert.equal(section.warnings.length, 2);

  // New documents and matching values pass through untouched.
  const created = preserveExistingOwnership(
    'semesters', 'fall-2027', { id: 'fall-2027', departmentId: 'eee' }, undefined,
  );
  assert.equal(created.data.departmentId, 'eee');
  assert.equal(created.warnings.length, 0);
  const matching = preserveExistingOwnership(
    'sections', 'sec-5a',
    { id: 'sec-5a', departmentId: 'cse', semesterId: 'spring-2027' },
    { id: 'sec-5a', departmentId: 'cse', semesterId: 'spring-2027' },
  );
  assert.equal(matching.warnings.length, 0);
});

test('prepareSyncDoc: existing doc keeps createdAt, seed departmentId wins, merge write', () => {
  const ts = { sentinel: 'serverTimestamp' };
  const existingCreatedAt = { seconds: 1700000000, nanoseconds: 0 };
  const prepared = prepareSyncDoc(
    'semesters',
    { id: 'spring-2027', departmentId: 'cse', name: 'Spring 2027', code: 'SP27', isCurrent: true, isPublished: true, routinePublished: true },
    { id: 'spring-2027', departmentId: 'eee', name: 'Spring 2027', code: 'SP27', isCurrent: true, isPublished: true, routinePublished: true, createdAt: existingCreatedAt, updatedAt: existingCreatedAt },
    ts,
  );
  assert.equal(prepared.isNew, false);
  assert.equal(prepared.merge, true);
  assert.equal(prepared.data.departmentId, 'cse');
  assert.equal(prepared.data.createdAt, existingCreatedAt);
  assert.equal(prepared.data.updatedAt, ts);
});

test('prepareSyncDoc: disallowed existing fields force full replace and are dropped, admin edits preserved', () => {
  const ts = { sentinel: 'serverTimestamp' };
  const existingCreatedAt = { seconds: 1700000000, nanoseconds: 0 };
  const prepared = prepareSyncDoc(
    'faculty',
    { id: 'fac-cse-mun', departmentId: 'cse', fullName: 'Moinuddin', initials: 'MUN', publicContactVisible: false, advisorContext: '', verificationStatus: 'verified', isActive: true, deskNumber: undefined },
    {
      id: 'fac-cse-mun', departmentId: 'eee', fullName: 'Moinuddin', initials: 'MUN',
      publicContactVisible: false, advisorContext: '', verificationStatus: 'verified', isActive: true,
      deskNumber: 'Room 512', photoUrl: 'https://example.com/mun.jpg',
      importedFromFile: 'routine.xlsx', rawRow: 'junk',
      createdAt: existingCreatedAt, updatedAt: existingCreatedAt,
    },
    ts,
  );
  assert.equal(prepared.isNew, false);
  assert.equal(prepared.merge, false);
  assert.equal('importedFromFile' in prepared.data, false);
  assert.equal('rawRow' in prepared.data, false);
  assert.equal(prepared.data.departmentId, 'cse');
  assert.equal(prepared.data.deskNumber, 'Room 512');
  assert.equal(prepared.data.photoUrl, 'https://example.com/mun.jpg');
  assert.equal(prepared.data.createdAt, existingCreatedAt);
  assert.equal(prepared.data.updatedAt, ts);
  for (const key of Object.keys(prepared.data)) {
    assert.ok(SYNC_FIELD_ALLOWLISTS.faculty.includes(key), `unexpected field ${key}`);
  }
});

test('prepareSyncDoc: new doc gets createdAt+updatedAt, seed junk fields filtered', () => {
  const ts = { sentinel: 'serverTimestamp' };
  const prepared = prepareSyncDoc(
    'sections',
    { id: 'sec-5a', departmentId: 'cse', semesterId: 'spring-2027', label: '5A', isPublished: true, bogus: 1, createdAt: 'stale' },
    undefined,
    ts,
  );
  assert.equal(prepared.isNew, true);
  assert.equal(prepared.merge, true);
  assert.equal(prepared.data.createdAt, ts);
  assert.equal(prepared.data.updatedAt, ts);
  assert.equal('bogus' in prepared.data, false);
});

test('prepareSyncDoc: data_sources uses importedAt and never createdAt/updatedAt', () => {
  const ts = { sentinel: 'serverTimestamp' };
  const created = prepareSyncDoc(
    'data_sources',
    { id: 'src-1', title: 'Routine', fileName: 'routine.pdf', pageCount: 12 },
    undefined,
    ts,
  );
  assert.equal(created.data.importedAt, ts);
  assert.equal('createdAt' in created.data, false);
  assert.equal('updatedAt' in created.data, false);

  const replaced = prepareSyncDoc(
    'data_sources',
    { id: 'src-1', title: 'Routine', fileName: 'routine.pdf', pageCount: 12 },
    { id: 'src-1', title: 'Routine', fileName: 'routine.pdf', pageCount: 10, notes: 'keep me', extra: true },
    ts,
  );
  assert.equal(replaced.merge, false);
  assert.equal(replaced.data.notes, 'keep me');
  assert.equal(replaced.data.pageCount, 12);
  assert.equal('extra' in replaced.data, false);
  assert.equal(replaced.data.importedAt, ts);
});
