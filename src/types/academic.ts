export type DepartmentStatus = 'active' | 'upcoming';
export type UserRole = 'student' | 'room_manager' | 'admin';
export type VerificationStatus = 'pending' | 'verified' | 'flagged' | 'conflict_pending' | 'rejected';
export type ImportedVerificationStatus = 'pending' | 'verified' | 'conflict' | 'duplicate_suspected' | 'rejected';
export type DayOfWeek = 'SATURDAY' | 'SUNDAY' | 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY';
export type EventCategory = 'registration' | 'examination' | 'holiday' | 'deadline' | 'academic_activity';
export type RoomType = 'Classroom' | 'Computer Lab' | 'EEE Lab' | 'Physics Lab' | 'Other';
export type ReservationType = 'student_booking' | 'exam' | 'special_class' | 'meeting' | 'admin_block' | 'maintenance';
export type RoomRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface Department {
  id: string;
  code: string;
  name: string;
  shortName: string;
  status: DepartmentStatus;
  isActive: boolean;
  description?: string;
  headName?: string;
  coordinatorName?: string;
}

export interface Semester {
  id: string;
  departmentId: string;
  name: string;
  code: string;
  isCurrent: boolean;
  isPublished: boolean;
  routinePublished: boolean;
  lastUpdatedDisplay?: string;
  sourceDocument?: string;
}

export interface Course {
  id: string;
  departmentId: string;
  semesterId: string;
  code: string;
  displayCode: string;
  title?: string;
  credits?: number;
  prerequisites?: string;
  packageContext: 'ID_HOLDER_41' | 'PROGRAM_ID_42' | 'ROUTINE_ONLY';
  packageSemesterLabel?: string;
  packageGroupLabel?: string;
  isLab: boolean;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  sourceDocument?: string;
  sourcePage?: number;
}

export interface Section {
  id: string;
  departmentId: string;
  semesterId: string;
  label: string;
  isPublished: boolean;
  sourceDocument?: string;
}

export interface FacultyPublic {
  id: string;
  departmentId: string;
  fullName: string;
  initials: string;
  designation?: string;
  officialEmail?: string;
  publicPhone?: string;
  /** Desk/office number, shown publicly only when verified and provided. */
  deskNumber?: string;
  /** Verified faculty photograph URL, when available. */
  photoUrl?: string;
  publicContactVisible: boolean;
  advisorContext: 'ID_HOLDER_41' | 'PROGRAM_ID_42' | 'ROUTINE_ONLY' | 'ADMIN_ADDED';
  idRange?: string;
  verificationStatus: 'pending' | 'verified' | 'flagged';
  isActive: boolean;
  sourceDocument?: string;
  sourcePage?: number;
}

export interface FacultyPrivate {
  facultyId: string;
  personalPhone?: string;
  personalEmail?: string;
  sourceDocument?: string;
  sourcePage?: number;
}

export interface Room {
  id: string;
  roomNumber: string;
  building?: string;
  roomType: RoomType;
  verifiedCapacity?: number | null;
  capacityVerified: boolean;
  availabilityConfirmed: boolean;
  departmentId?: string;
  isActive: boolean;
  notes?: string;
  sourceDocument?: string;
}

export interface ClassSchedule {
  id: string;
  departmentId: string;
  semesterId: string;
  sectionId?: string;
  sectionLabel: string;
  courseId?: string;
  courseCode: string;
  courseTitle?: string;
  isLab: boolean;
  facultyId?: string;
  facultyInitials?: string;
  facultyName?: string;
  roomId: string;
  roomNumber: string;
  dayOfWeek: DayOfWeek;
  slotIndex: number;
  startTime: string;
  endTime: string;
  timeLabel: string;
  isPublished: boolean;
  verificationStatus: 'pending' | 'verified' | 'flagged';
  sourceDocument?: string;
  sourcePage?: number;
  notes?: string;
}

export interface AcademicEvent {
  id: string;
  departmentId: string;
  semesterId: string;
  title: string;
  category: EventCategory;
  startDate: string;
  endDate: string;
  dateDisplay: string;
  description?: string;
  sourceContext: 'ID_HOLDER_41' | 'PROGRAM_ID_42' | 'BOTH' | 'ADMIN';
  sourceDocument?: string;
  sourcePage?: number;
  hasConflict: boolean;
  conflictGroup?: string;
  conflictNote?: string;
  isPublished: boolean;
  verificationStatus: 'pending' | 'verified' | 'conflict_pending' | 'rejected';
  verifiedBy?: string;
}

/** One course a student selected for their personalized (open-credit) routine. */
export interface SelectedCourse {
  courseId: string;
  courseCode: string;
  displayCode: string;
  title?: string;
  /** Study-semester label the course belongs to, e.g. "6th". */
  semesterLabel?: string;
  /** Section the student attends for this course, e.g. "6B". */
  sectionLabel: string;
  isLab?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  studentId?: string;
  departmentId?: string;
  role: UserRole;
  isActive: boolean;
  /** True once the student completed the academic-profile step. */
  profileCompleted?: boolean;
  /** Saved personalized-routine course selections (open-credit system). */
  selectedCourses?: SelectedCourse[];
}

export interface RoomRequest {
  id: string;
  requesterUid: string;
  requesterName: string;
  requesterEmail: string;
  roomId: string;
  roomNumber: string;
  date: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  expectedParticipants: number;
  purpose: string;
  status: RoomRequestStatus;
  reviewerUid?: string;
  reviewerNotes?: string;
}

export interface RoomReservation {
  id: string;
  roomId: string;
  roomNumber: string;
  date: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  reservationType: ReservationType;
  publicLabel: string;
  requestId?: string;
  status: 'approved' | 'cancelled';
  approvedByUid?: string;
  cancellationReason?: string;
}

export interface RoomDayLockSlot {
  reservationId: string;
  startMinutes: number;
  endMinutes: number;
  publicLabel: string;
}

export interface RoomDayLock {
  roomId: string;
  date: string;
  slots: RoomDayLockSlot[];
}

export interface DataSource {
  id: string;
  title: string;
  fileName: string;
  pageCount: number;
  notes?: string;
}

export interface ImportedRecord {
  id: string;
  sourceId: string;
  sourceDocument: string;
  sourcePage?: number;
  recordType: 'calendar_event' | 'faculty' | 'course' | 'class_schedule';
  context: 'ID_HOLDER_41' | 'PROGRAM_ID_42' | 'CLASS_ROUTINE';
  targetCollection?: string;
  targetId?: string;
  originalValue: Record<string, unknown>;
  normalizedValue?: Record<string, unknown>;
  verificationStatus: ImportedVerificationStatus;
  conflictDetails?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface RoutineReport {
  id: string;
  reporterUid: string;
  reporterEmail?: string;
  scheduleId?: string;
  sectionLabel?: string;
  courseCode?: string;
  issueDescription: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'room_manager';
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  reason?: string;
  createdAt?: unknown;
}
