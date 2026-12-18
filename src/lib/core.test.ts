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

test('timetable PDF export produces a valid landscape document structure', () => {
  // Minimal JPEG-like payload; the writer embeds bytes verbatim (DCTDecode).
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdf = buildImagePdf(jpeg, 1400, 900, 'Class Routine (Section 6B)');
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('/MediaBox [0 0 842 595]')); // A4 landscape
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.ok(text.includes('startxref'));
});
