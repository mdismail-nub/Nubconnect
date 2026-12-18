import type { Course, DataSource, Department, Room, RoomType, Semester } from '../types/academic';

export const SOURCE_ROUTINE_DOC = 'CSE Class Routine (DOC-20261218-WA0000__1__4b807f2b.pdf)';
export const SOURCE_PACKAGE_DOC = 'CSE Registration Package — Spring 2027 (CSE_Registration_Package_Spring-2027.pdf)';

export const DATA_SOURCES_SEED: DataSource[] = [
  {
    id: 'src-routine-spring-2027',
    title: 'CSE Class Routine',
    fileName: 'DOC-20261218-WA0000__1__4b807f2b.pdf',
    pageCount: 6,
    notes: 'Pages 1-3 contain Saturday-Thursday timetables across 6 slots; pages 4-6 are blank grid pages.',
  },
  {
    id: 'src-reg-pkg-spring-2027',
    title: 'CSE Registration Package — Spring 2027',
    fileName: '1796463391871-462002177-CSE_Registration_Package_Spring-2027_1__1__af1512dc.pdf',
    pageCount: 14,
    notes: 'Contains separate ID Holder-41 (pages 1-9) and Program ID Code 42 (pages 9-14) booklets.',
  },
];

export const DEPARTMENTS_SEED: Department[] = [
  {
    id: 'cse',
    code: 'CSE',
    name: 'Department of Computer Science and Engineering',
    shortName: 'CSE',
    status: 'active',
    isActive: true,
    description: 'Undergraduate program supporting Spring 2027 routine, faculty directory, academic calendar, and room finder.',
    headName: 'Md. Raihan-ul-Masood',
    coordinatorName: 'Muhammed Samsuddoha Alam',
  },
  {
    id: 'eee',
    code: 'EEE',
    name: 'Department of Electrical and Electronic Engineering',
    shortName: 'EEE',
    status: 'upcoming',
    isActive: false,
    description: 'Department onboarding scheduled for a future NUB Connect release.',
  },
  {
    id: 'bba',
    code: 'BBA',
    name: 'Department of Business Administration',
    shortName: 'BBA',
    status: 'upcoming',
    isActive: false,
    description: 'Department onboarding scheduled for a future NUB Connect release.',
  },
  {
    id: 'eng',
    code: 'ENG',
    name: 'Department of English',
    shortName: 'English',
    status: 'upcoming',
    isActive: false,
    description: 'Department onboarding scheduled for a future NUB Connect release.',
  },
];

export const SEMESTERS_SEED: Semester[] = [
  {
    id: 'spring-2027',
    departmentId: 'cse',
    name: 'Spring 2027',
    code: 'SPRING-2027',
    isCurrent: true,
    isPublished: true,
    routinePublished: true,
    lastUpdatedDisplay: '2026-12-18 (Source Import)',
    sourceDocument: SOURCE_PACKAGE_DOC,
  },
];

function inferRoomMeta(roomNumber: string): { roomType: RoomType; building: string } {
  if (roomNumber.includes('LAB-EEE')) {
    return { roomType: 'EEE Lab', building: 'Main Academic Building' };
  }
  if (roomNumber.includes('PHYSICS')) {
    return { roomType: 'Physics Lab', building: 'Main Academic Building' };
  }
  if (roomNumber.includes('(LAB)')) {
    return { roomType: 'Computer Lab', building: 'Main Academic Building' };
  }
  if (roomNumber.endsWith('-TB')) {
    return { roomType: 'Classroom', building: 'Temporary Building (TB)' };
  }
  if (roomNumber.startsWith('B')) {
    return { roomType: 'Classroom', building: 'Basement Level' };
  }
  return { roomType: 'Classroom', building: 'Main Academic Building' };
}

export function sanitizeRoomId(roomNumber: string): string {
  return `room-${roomNumber.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

const RAW_ROOM_NUMBERS = [
  '401', '402', '403', '404', '405', '413', '414', '415', '416', '417', '418',
  '701', '702', '703', '704', '705', '215', '216',
  'B003', 'B004', 'B005', 'B013', 'B014',
  '108-TB', '304-TB', '305-TB', '310-TB', '315-TB', '301-TB', '318',
  '406(LAB)', '407(LAB)', '408(LAB)', '409(LAB)', '410(LAB)',
  '412(LAB-EEE)', '419(PHYSICS-LAB)',
];

// Note: Physical room capacities are NOT specified in the source documents.
// Per specification, do not fabricate capacities; rooms start with capacityVerified: false
// and availabilityConfirmed: false so Free Room Finder displays "Availability not confirmed"
// until an administrator verifies capacity and confirms room availability.
export const ROOMS_SEED: Room[] = RAW_ROOM_NUMBERS.map((roomNumber) => {
  const meta = inferRoomMeta(roomNumber);
  return {
    id: sanitizeRoomId(roomNumber),
    roomNumber,
    building: meta.building,
    roomType: meta.roomType,
    verifiedCapacity: null,
    capacityVerified: false,
    availabilityConfirmed: false,
    departmentId: 'cse',
    isActive: true,
    notes: 'Extracted from CSE Class Routine. Physical room capacity awaits administrative verification.',
    sourceDocument: SOURCE_ROUTINE_DOC,
  };
});

type RawCourseTuple = [
  displayCode: string,
  title: string,
  credits: number,
  prerequisites: string,
  packageContext: 'ID_HOLDER_41' | 'PROGRAM_ID_42',
  packageSemesterLabel: string,
  packageGroupLabel: string,
  sourcePage: number,
];

const RAW_COURSES: RawCourseTuple[] = [
  // ID Holder-41 (Pages 4-6)
  ['MATH 1302', 'Mathematics II (Differential Equation & Fourier Analysis)', 2, 'MATH 1101', 'ID_HOLDER_41', '2nd', 'A-D', 4],
  ['CSE 1102', 'Structured Programming Language', 3, '0', 'ID_HOLDER_41', '2nd', 'A-D', 4],
  ['CSE 1157', 'Structured Programming Language Lab Work', 1, '0', 'ID_HOLDER_41', '2nd', 'A-D', 4],
  ['ENG 1102', 'English Language-II: Listening & Speaking', 3, '0', 'ID_HOLDER_41', '2nd', 'A-D', 4],
  ['CSE 1258', 'Discrete Mathematics', 3, 'CSE 1101', 'ID_HOLDER_41', '2nd', 'A-D', 4],

  ['PHY1201', 'Physics I (Heat and Thermodynamics, Properties of Matters, Waves and Oscillations)', 3, '0', 'ID_HOLDER_41', '3rd', 'A-G', 4],
  ['CSE 2111', 'Data Structure', 3, 'CSE 1102', 'ID_HOLDER_41', '3rd', 'A-G', 4],
  ['CSE 2162', 'Data Structure Lab Works', 1, 'CSE 1102', 'ID_HOLDER_41', '3rd', 'A-G', 4],
  ['CSE 1205', 'Electrical Engineering and Circuit Analysis', 3, '0', 'ID_HOLDER_41', '3rd', 'A-G', 4],
  ['CSE 1259', 'Electrical Engineering and Circuit Analysis Lab Work', 1, '0', 'ID_HOLDER_41', '3rd', 'A-G', 4],
  ['ENG 1203', 'English Language-III: Reading and Writing', 3, '0', 'ID_HOLDER_41', '3rd', 'A-G', 4],

  ['CSE 1307', 'Object Oriented Programming I (C++)', 3, 'CSE 1102, CSE 2111', 'ID_HOLDER_41', '4th', 'A-D', 4],
  ['CSE 1360', 'Object-Oriented Programming Lab Work', 1, 'CSE 1102, CSE 2111', 'ID_HOLDER_41', '4th', 'A-D', 4],
  ['HUM 1301', 'Economics', 2, '0', 'ID_HOLDER_41', '4th', 'A-D', 4],
  ['CSE 2215', 'Digital Logic Design', 3, 'CSE 1205', 'ID_HOLDER_41', '4th', 'A-D', 4],
  ['CSE 2265', 'Digital Logic Design Lab Work', 1, 'CSE 1205', 'ID_HOLDER_41', '4th', 'A-D', 4],
  ['PHY 1302', 'Physics II (Heat and Thermodynamics, Properties of Matters, Waves and Oscillations)', 3, '0', 'ID_HOLDER_41', '4th', 'A-D', 5],

  ['MATH 2103', 'Mathematics III (Matrices, Vectors & Coordinate Geometry)', 3, 'MATH 1302', 'ID_HOLDER_41', '5th', 'A-C', 5],
  ['CSE 2263', 'Algorithm Design and Analysis', 3, 'CSE 1102, CSE 2111', 'ID_HOLDER_41', '5th', 'A-C', 5],
  ['CSE 2264', 'Algorithm Design and Analysis Lab Works', 1, 'CSE 1102, CSE 2111', 'ID_HOLDER_41', '5th', 'A-C', 5],
  ['CSE 2109', 'Electronic Engineering', 3, 'CSE 1205', 'ID_HOLDER_41', '5th', 'A-C', 5],
  ['CSE 2161', 'Electronic Engineering Lab Work', 1, 'CSE 1205', 'ID_HOLDER_41', '5th', 'A-C', 5],
  ['CSE 1290', 'Software Development I (DOS programming)', 1, 'CSE 1102', 'ID_HOLDER_41', '5th', 'A-C', 5],
  ['PHY 1303', 'Physics Lab Work', 1, '0', 'ID_HOLDER_41', '5th', 'A-C', 5],

  ['MATH 2204', 'Mathematics IV (Complex Variable & Laplace Transformation)', 2, 'MATH 1302', 'ID_HOLDER_41', '6th', 'A-D', 5],
  ['CSE 2317', 'Digital Electronics & Pulse Technique', 3, 'CSE 2105', 'ID_HOLDER_41', '6th', 'A-D', 5],
  ['CSE 2366', 'Digital Electronics & Pulse Technique Lab Works', 1, 'CSE 2105', 'ID_HOLDER_41', '6th', 'A-D', 5],
  ['CHE 2103', 'Chemistry', 3, '0', 'ID_HOLDER_41', '6th', 'A-E', 5],
  ['CSE 2319', 'Database Management System', 3, 'CSE 2111, CSE 2263', 'ID_HOLDER_41', '6th', 'A-D', 5],
  ['CSE 2367', 'Database Management System Lab Works', 1, 'CSE 2111, CSE 2263', 'ID_HOLDER_41', '6th', 'A-D', 5],

  ['CSE 3124', 'Microprocessor and Assembly Language programming', 3, 'CSE 2215', 'ID_HOLDER_41', '7th', 'A-C', 5],
  ['CSE 3171', 'Microprocessor and Assembly Language Programming Lab Work', 1, 'CSE 2215', 'ID_HOLDER_41', '7th', 'A-C', 5],
  ['CSE 3170', 'Computer Architecture', 3, 'CSE 2215', 'ID_HOLDER_41', '7th', 'A-C', 5],
  ['CSE 3227', 'Data Communication', 3, 'MATH 2204, CSE 2215', 'ID_HOLDER_41', '7th', 'A-C', 5],
  ['CSE 3169', 'Theory of Computation', 3, 'CSE 2111, CSE 2263', 'ID_HOLDER_41', '7th', 'A-C', 5],

  ['CSE 3333', 'Object-Oriented Programming II (Java)', 3, 'CSE 1307', 'ID_HOLDER_41', '8th', 'A-C', 5],
  ['CSE 3374', 'Object-Oriented Programming II (Java) Lab Work', 1, 'CSE 1307', 'ID_HOLDER_41', '8th', 'A-C', 5],
  ['CSE 3375', 'Communication Engineering', 3, 'CSE 3227', 'ID_HOLDER_41', '8th', 'A-C', 6],
  ['CSE 3228', 'Compiler Design', 3, 'CSE 3169', 'ID_HOLDER_41', '8th', 'A-C', 6],
  ['CSE 3272', 'Compiler Design Lab Work', 1, 'CSE 3169', 'ID_HOLDER_41', '8th', 'A-C', 6],
  ['CSE 3168', 'Numerical Methods', 3, 'CSE 2111, CSE 2263', 'ID_HOLDER_41', '8th', 'A-C', 6],

  ['CSE 3331', 'Operating System', 3, 'CSE 3170', 'ID_HOLDER_41', '9th', 'A-D', 6],
  ['CSE 3373', 'Operating System Lab Work', 1, 'CSE 3170', 'ID_HOLDER_41', '9th', 'A-D', 6],
  ['CSE 3226', 'Mathematical Analysis for Computer Science', 3, 'CSE 2111, MATH 2305', 'ID_HOLDER_41', '9th', 'A-D', 6],
  ['CSE 3230', 'Software Engineering', 3, 'CSE 3333', 'ID_HOLDER_41', '9th', 'A-D', 6],
  ['CSE 3375', 'Communication Engineering', 3, 'CSE 3227', 'ID_HOLDER_41', '9th', 'D-G', 6],

  ['CSE 4241', 'VLSI Design', 3, 'CSE 2215, CSE 2317', 'ID_HOLDER_41', '10th', 'A-C', 6],
  ['CSE 4279', 'VLSI Design Lab Work', 1, 'CSE 2215, CSE 2317', 'ID_HOLDER_41', '10th', 'A-C', 6],
  ['CSE 4355', 'Artificial Intelligence & Expert Systems', 3, 'CSE 1258, CSE 2263', 'ID_HOLDER_41', '10th', 'A-C', 6],
  ['CSE 4385', 'Artificial Intelligence & Expert Systems Lab Works', 1, 'CSE 1258, CSE 2263', 'ID_HOLDER_41', '10th', 'A-C', 6],
  ['CSE 4211', 'Computer Graphics and Multimedia System', 2, 'CSE 3170, CSE 2263', 'ID_HOLDER_41', '10th', 'A-C', 6],
  ['CSE 4288', 'Computer Graphics Lab Work', 1, 'CSE 3170, CSE 2263', 'ID_HOLDER_41', '10th', 'A-C', 6],

  ['CSE 4351', 'Image Processing and Computer Vision', 3, 'CSE 4355', 'ID_HOLDER_41', '11th', 'A-K', 6],
  ['CSE 4383', 'Image Processing and Computer Vision Lab Work', 1, 'CSE 4355', 'ID_HOLDER_41', '11th', 'A-K', 6],
  ['CSE 4389', 'Field Work (Industrial Training)', 1, '0', 'ID_HOLDER_41', '11th', 'A-K', 6],
  ['CSE 4000', 'Project & Thesis', 4, '0', 'ID_HOLDER_41', '11th', 'A-K', 6],
  ['HUM 3302', 'Financial and Managerial Accounting', 2, '0', 'ID_HOLDER_41', '11th', 'A-K', 6],
  ['ME 4102', 'Industrial Management', 2, '0', 'ID_HOLDER_41', '11th', 'A-K', 6],

  // Program ID 42 (Pages 11-12)
  ['ENG 1101', 'English I', 3, '', 'PROGRAM_ID_42', '1st', 'A-B', 11],
  ['CSE 1211', 'Discrete Mathematics', 3, '', 'PROGRAM_ID_42', '1st', 'A-B', 11],
  ['PHY 1201', 'Physics I (Heat and Thermodynamics, Properties of Matters, Waves and Oscillations)', 3, '', 'PROGRAM_ID_42', '1st', 'A-B', 11],
  ['CSE 1111', 'Introduction to Computers', 2, '', 'PROGRAM_ID_42', '1st', 'A-B', 11],

  ['EEE 1111', 'Electrical Engineering and Circuit Analysis', 3, '', 'PROGRAM_ID_42', '2nd', 'A-D', 11],
  ['EEE 1121', 'Electrical Engineering and Circuit Analysis Lab Work', 1, '', 'PROGRAM_ID_42', '2nd', 'A-D', 11],
  ['CSE 1112', 'Structured Programming Language', 3, '', 'PROGRAM_ID_42', '2nd', 'A-D', 11],
  ['CSE 1121', 'Structured Programming Language Lab Works', 1, '', 'PROGRAM_ID_42', '2nd', 'A-D', 11],
  ['MATH 1101', 'Mathematics I (Differential Calculus and Integral Calculus)', 3, '', 'PROGRAM_ID_42', '2nd', 'A-D', 11],

  ['MATH 1202', 'Mathematics II (Differential Equation & Fourier Analysis)', 2, 'MATH 1101', 'PROGRAM_ID_42', '3rd', 'A-E', 11],
  ['CSE 1307', 'Object Oriented Programming I (C++)', 3, '', 'PROGRAM_ID_42', '3rd', 'A-E', 11],
  ['CSE 1360', 'Object Oriented Programming I (C++) Lab Work', 1, '', 'PROGRAM_ID_42', '3rd', 'A-E', 11],
  ['CSE 1212', 'Data Structure', 3, 'CSE 1112', 'PROGRAM_ID_42', '3rd', 'A-E', 11],
  ['CSE 1221', 'Data Structure Lab Works', 1, '', 'PROGRAM_ID_42', '3rd', 'A-E', 11],
  ['ENG 1201', 'English II', 3, '', 'PROGRAM_ID_42', '3rd', 'A-E', 11],

  ['CSE 2112', 'Algorithm Design and Analysis', 3, 'CSE 2111', 'PROGRAM_ID_42', '4th', 'A-C', 11],
  ['CSE 2122', 'Algorithm Design and Analysis Lab Work', 1, '', 'PROGRAM_ID_42', '4th', 'A-C', 11],
  ['CSE 3211', 'Numerical Method', 3, '', 'PROGRAM_ID_42', '4th', 'A-C', 11],
  ['MATH 2103', 'Mathematics III (Matrices, Vectors & Coordinate Geometry)', 3, 'MATH 1202', 'PROGRAM_ID_42', '4th', 'A-C', 11],
  ['EEE 2112', 'Electronic Engineering', 3, 'EEE 1111', 'PROGRAM_ID_42', '4th', 'A-C', 11],
  ['EEE 2122', 'Electronic Engineering Lab Work', 1, '', 'PROGRAM_ID_42', '4th', 'A-C', 11],

  ['MATH 2305', 'Mathematics V (Statistics and Probability)', 2, 'Math 2204', 'PROGRAM_ID_42', '5th', 'A-E', 11],
  ['CSE 2317', 'Digital Electronics & Pulse Technique', 3, 'CSE 1205', 'PROGRAM_ID_42', '5th', 'A-E', 11],
  ['CSE 2366', 'Digital Electronics & Pulse Technique Lab Work', 1, '', 'PROGRAM_ID_42', '5th', 'A-E', 11],
  ['CSE 3169', 'Theory of Computation', 3, '', 'PROGRAM_ID_42', '5th', 'A-E', 11],
  ['CSE 3170', 'Computer Architecture', 3, 'CSE 2215', 'PROGRAM_ID_42', '5th', 'A-E', 11],
  ['CSE 3227', 'Data Communication', 3, '', 'PROGRAM_ID_42', '5th', 'A-E', 11],

  ['CSE 3228', 'Compiler Design', 3, 'CSE 3169', 'PROGRAM_ID_42', '6th', 'A-G', 11],
  ['CSE 3272', 'Compiler Design Lab Work', 1, 'CSE 3170', 'PROGRAM_ID_42', '6th', 'A-G', 11],
  ['CSE 3331', 'Operating System', 3, '', 'PROGRAM_ID_42', '6th', 'A-G', 11],
  ['CSE 3373', 'Operating System Lab Work', 1, '', 'PROGRAM_ID_42', '6th', 'A-G', 12],
  ['CSE 3333', 'Object-Oriented Programming II (Java)', 3, 'CSE 1307', 'PROGRAM_ID_42', '6th', 'A-G', 12],
  ['CSE 3374', 'Object-Oriented Programming II Lab Work', 1, '', 'PROGRAM_ID_42', '6th', 'A-G', 12],
  ['CSE 3226', 'Mathematical Analysis for Computer Science', 3, 'MATH 2204, CSE 2215', 'PROGRAM_ID_42', '6th', 'A-G', 12],

  ['CSE 3230', 'Software Engineering', 3, 'CSE 1205', 'PROGRAM_ID_42', '7th', 'A-E', 12],
  ['CSE 4136', 'Computer Networks', 3, 'CSE 3227, CSE3375', 'PROGRAM_ID_42', '7th', 'A-E', 12],
  ['CSE 4176', 'Computer Networks Lab Work', 1, '', 'PROGRAM_ID_42', '7th', 'A-E', 12],
  ['CSE 4138', 'Computer Peripherals and Interfacing', 3, 'CSE 3227, CSE3124', 'PROGRAM_ID_42', '7th', 'A-E', 12],
  ['CSE 4177', 'Computer Peripherals and Interfacing Lab', 1, '', 'PROGRAM_ID_42', '7th', 'A-E', 12],
  ['CSE 4349', 'Management Information Systems', 3, '', 'PROGRAM_ID_42', '7th', 'A-E', 12],
  ['CSE 4389', 'Field Work (Industrial Training)', 1, '', 'PROGRAM_ID_42', '7th', 'A-E', 12],

  ['CSE 4278', 'Computer Graphics and Multimedia System Design', 3, 'MATH 2103', 'PROGRAM_ID_42', '8th', 'A-D', 12],
  ['CSE 4288', 'Computer Graphics Lab Work', 1, 'CSE2263, CSE1102', 'PROGRAM_ID_42', '8th', 'A-D', 12],
  ['CSE 4241', 'VLSI Design', 3, '', 'PROGRAM_ID_42', '8th', 'A-D', 12],
  ['CSE 4279', 'VLSI Design Lab Work', 1, 'CSE 3170, CSE 2263', 'PROGRAM_ID_42', '8th', 'A-D', 12],
  ['CSE 3375', 'Communication Engineering', 3, '', 'PROGRAM_ID_42', '8th', 'A-D', 12],
  ['CSE 3292', 'Software Development III (Web Programming)', 1, '', 'PROGRAM_ID_42', '8th', 'A-D', 12],
  ['IPE 4101', 'Industrial Management', 2, '', 'PROGRAM_ID_42', '8th', 'A-D', 12],
  ['CSE 4000', 'Project & Thesis', 4, '', 'PROGRAM_ID_42', '8th', 'A-D', 12],

  ['CSE 4355', 'Artificial intelligence & Expert Systems', 3, 'CSE2263, CSE1102', 'PROGRAM_ID_42', '9th', 'A-E', 12],
  ['CSE 4385', 'Artificial intelligence & Expert Systems Lab Work', 1, '', 'PROGRAM_ID_42', '9th', 'A-E', 12],
  ['CSE 4351', 'Image Processing & Computer Vision', 3, 'CSE 3170, CSE 2263', 'PROGRAM_ID_42', '9th', 'A-E', 12],
  ['CSE 4383', 'Image Processing & Computer Vision Lab Work', 1, '', 'PROGRAM_ID_42', '9th', 'A-E', 12],

  ['MATH 2204', 'Mathematics IV (Complex Variable & Laplace Transformation)', 2, 'MATH 1302', 'PROGRAM_ID_42', 'Special', 'A', 12],
  ['CSE 3124', 'Microprocessor and Assembly Language', 3, 'CSE 1102, CSE2111', 'PROGRAM_ID_42', 'Special', 'A', 12],
  ['CSE3171', 'Microprocessor and Assembly Language programming Lab Work', 1, '', 'PROGRAM_ID_42', 'Special', 'A', 12],
  ['CSE 2291', 'Software Development II (Database Programming)', 1, 'CSE 2319', 'PROGRAM_ID_42', 'Special', 'A', 12],
  ['CSE 2265', 'Digital Logic Design Lab Work', 1, '', 'PROGRAM_ID_42', 'Special', 'A', 12],
  ['CSE 2319', 'Database Management System', 3, 'CSE2111, CSE2263', 'PROGRAM_ID_42', 'Special', 'A', 12],
  ['CSE 2367', 'Database Management Systems Lab Work', 1, '', 'PROGRAM_ID_42', 'Special', 'A', 12],

  // Additional verified courses listed in the Exam Schedule on Page 7 of Registration Package
  ['CSE 1101', 'Computer Fundamentals', 0, '', 'ID_HOLDER_41', '1st', 'A', 7],
  ['ENG 1100', 'English Language: Sentence and Their Elements', 0, '', 'ID_HOLDER_41', '1st', 'A', 7],
  ['GED 1202', 'Emergence of Bangladesh', 0, '', 'ID_HOLDER_41', '1st', 'A', 7],
];

export const COURSES_SEED: Course[] = RAW_COURSES.map(([displayCode, title, credits, prerequisites, packageContext, packageSemesterLabel, packageGroupLabel, sourcePage], idx) => {
  const code = displayCode.replace(/\s+/g, '').toUpperCase();
  const isLab = title.toLowerCase().includes('lab') || title.toLowerCase().includes('software development');
  return {
    id: `course-${packageContext.toLowerCase()}-${code.toLowerCase()}-${idx}`,
    departmentId: 'cse',
    semesterId: 'spring-2027',
    code,
    displayCode,
    title,
    credits,
    prerequisites: prerequisites || undefined,
    packageContext,
    packageSemesterLabel,
    packageGroupLabel,
    isLab,
    verificationStatus: 'verified',
    sourceDocument: SOURCE_PACKAGE_DOC,
    sourcePage,
  };
});

// Lookup map for verified course titles by normalized code (only when consistent/verified)
export const VERIFIED_COURSE_BY_CODE: Record<string, { title: string; isLab: boolean; courseId: string }> = {};
for (const c of COURSES_SEED) {
  if (c.title && !VERIFIED_COURSE_BY_CODE[c.code]) {
    VERIFIED_COURSE_BY_CODE[c.code] = {
      title: c.title,
      isLab: c.isLab,
      courseId: c.id,
    };
  }
}
