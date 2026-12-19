import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ImportPreview } from '../lib/importParser';
import { intervalsOverlap } from '../lib/validation';
import type {
  AcademicEvent,
  AuditLog,
  ClassSchedule,
  Course,
  DataSource,
  Department,
  FacultyPrivate,
  FacultyPublic,
  ImportedRecord,
  ReservationType,
  Room,
  RoomDayLock,
  RoomRequest,
  RoomReservation,
  RoutineReport,
  Section,
  SelectedCourse,
  Semester,
  UserProfile,
  UserRole,
} from '../types/academic';
import {
  COURSES_SEED,
  DATA_SOURCES_SEED,
  DEPARTMENTS_SEED,
  ROOMS_SEED,
  SEMESTERS_SEED,
} from '../data/catalogSeed';
import { FACULTY_PRIVATE_SEED, FACULTY_PUBLIC_SEED } from '../data/facultySeed';
import { ACADEMIC_EVENTS_SEED } from '../data/calendarSeed';
import {
  CLASS_SCHEDULES_SEED,
  IMPORTED_RECORDS_SEED,
  SECTIONS_SEED,
} from '../data/routineSeed';

export const BOOTSTRAP_ADMIN_EMAIL = 'mdismailpcc0@gmail.com';

export interface PublicAcademicBundle {
  departments: Department[];
  semesters: Semester[];
  sections: Section[];
  courses: Course[];
  faculty: FacultyPublic[];
  rooms: Room[];
  schedules: ClassSchedule[];
  events: AcademicEvent[];
  reservations: RoomReservation[];
  dataSources: DataSource[];
  isFirestoreSeeded: boolean;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function fetchPublicAcademicBundle(isAdminOrManager: boolean): Promise<PublicAcademicBundle> {
  try {
    const [
      deptSnap,
      semSnap,
      secSnap,
      courseSnap,
      facSnap,
      roomSnap,
      schedSnap,
      eventSnap,
      resSnap,
      srcSnap,
    ] = await Promise.all([
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'departments'), limit(50))
          : query(collection(db, 'departments'), where('status', 'in', ['active', 'upcoming']), limit(50)),
      ),
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'semesters'), limit(50))
          : query(collection(db, 'semesters'), where('isPublished', '==', true), limit(50)),
      ),
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'sections'), limit(150))
          : query(collection(db, 'sections'), where('isPublished', '==', true), limit(150)),
      ),
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'courses'), limit(250))
          : query(collection(db, 'courses'), where('verificationStatus', '==', 'verified'), limit(250)),
      ),
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'faculty'), limit(200))
          : query(
              collection(db, 'faculty'),
              where('verificationStatus', '==', 'verified'),
              where('isActive', '==', true),
              limit(200),
            ),
      ),
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'rooms'), limit(150))
          : query(collection(db, 'rooms'), where('isActive', '==', true), limit(150)),
      ),
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'class_schedules'), limit(600))
          : query(
              collection(db, 'class_schedules'),
              where('isPublished', '==', true),
              where('verificationStatus', '==', 'verified'),
              limit(600),
            ),
      ),
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'academic_events'), limit(200))
          : query(
              collection(db, 'academic_events'),
              where('isPublished', '==', true),
              where('verificationStatus', '==', 'verified'),
              limit(200),
            ),
      ),
      getDocs(
        isAdminOrManager
          ? query(collection(db, 'room_reservations'), limit(300))
          : query(collection(db, 'room_reservations'), where('status', '==', 'approved'), limit(300)),
      ),
      getDocs(query(collection(db, 'data_sources'), limit(20))),
    ]);

    const isFirestoreSeeded = !deptSnap.empty && !semSnap.empty;

    return {
      departments: isFirestoreSeeded ? deptSnap.docs.map((d) => d.data() as Department) : DEPARTMENTS_SEED,
      semesters: isFirestoreSeeded ? semSnap.docs.map((d) => d.data() as Semester) : SEMESTERS_SEED,
      sections: !secSnap.empty ? secSnap.docs.map((d) => d.data() as Section) : SECTIONS_SEED,
      courses: !courseSnap.empty ? courseSnap.docs.map((d) => d.data() as Course) : COURSES_SEED,
      faculty: !facSnap.empty ? facSnap.docs.map((d) => d.data() as FacultyPublic) : FACULTY_PUBLIC_SEED,
      rooms: !roomSnap.empty ? roomSnap.docs.map((d) => d.data() as Room) : ROOMS_SEED,
      schedules: !schedSnap.empty ? schedSnap.docs.map((d) => d.data() as ClassSchedule) : CLASS_SCHEDULES_SEED,
      events: !eventSnap.empty ? eventSnap.docs.map((d) => d.data() as AcademicEvent) : ACADEMIC_EVENTS_SEED,
      reservations: resSnap.docs.map((d) => d.data() as RoomReservation),
      dataSources: !srcSnap.empty ? srcSnap.docs.map((d) => d.data() as DataSource) : DATA_SOURCES_SEED,
      isFirestoreSeeded,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'public_academic_bundle');
  }
}

export async function syncOrCreateUserProfile(authUser: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const userRef = doc(db, 'users', authUser.uid);
  try {
    const snap = await getDoc(userRef);
    const isBootstrap = authUser.emailVerified && authUser.email === BOOTSTRAP_ADMIN_EMAIL;

    let resolvedRole: UserRole = isBootstrap ? 'admin' : 'student';
    if (!isBootstrap) {
      const [adminDoc, rmDoc] = await Promise.all([
        getDoc(doc(db, 'admins', authUser.uid)),
        getDoc(doc(db, 'room_managers', authUser.uid)),
      ]);
      if (adminDoc.exists()) resolvedRole = 'admin';
      else if (rmDoc.exists()) resolvedRole = 'room_manager';
    }

    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      return {
        ...existing,
        role: isBootstrap ? 'admin' : resolvedRole,
      };
    }

    const newProfile: UserProfile = {
      uid: authUser.uid,
      email: authUser.email,
      displayName: authUser.displayName || authUser.email.split('@')[0],
      departmentId: 'cse',
      role: resolvedRole,
      isActive: true,
    };

    await setDoc(userRef, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${authUser.uid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: { displayName: string; studentId?: string; departmentId?: string },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim(),
      ...(updates.studentId !== undefined ? { studentId: updates.studentId.trim() } : {}),
      ...(updates.departmentId ? { departmentId: updates.departmentId } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Save the student's academic profile + personalized-routine selections on
 * their own users/{uid} document. Role/isActive are never written here, and
 * Firestore rules only allow the owner to change these fields.
 */
export async function savePersonalRoutineProfile(
  uid: string,
  updates: {
    displayName: string;
    studentId?: string;
    departmentId: string;
    selectedCourses: SelectedCourse[];
  },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim(),
      studentId: (updates.studentId ?? '').trim(),
      departmentId: updates.departmentId,
      profileCompleted: true,
      selectedCourses: updates.selectedCourses.map((course) => ({
        courseId: course.courseId,
        courseCode: course.courseCode,
        displayCode: course.displayCode,
        ...(course.title ? { title: course.title } : {}),
        ...(course.semesterLabel ? { semesterLabel: course.semesterLabel } : {}),
        sectionLabel: course.sectionLabel,
        isLab: Boolean(course.isLab),
      })),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchMyRoomRequests(uid: string): Promise<RoomRequest[]> {
  try {
    const q = query(
      collection(db, 'room_requests'),
      where('requesterUid', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as RoomRequest)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'room_requests');
  }
}

export async function fetchAllRoomRequests(): Promise<RoomRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'room_requests'), limit(200)));
    return snap.docs
      .map((d) => d.data() as RoomRequest)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'room_requests');
  }
}

export async function submitRoomRequest(input: Omit<RoomRequest, 'id' | 'status'>): Promise<RoomRequest> {
  const id = makeId('req');
  const payload: RoomRequest = {
    ...input,
    id,
    status: 'pending',
  };
  try {
    await setDoc(doc(db, 'room_requests', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `room_requests/${id}`);
  }
}

export async function cancelOwnRoomRequest(requestId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'room_requests', requestId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `room_requests/${requestId}`);
  }
}

async function writeAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<void> {
  const id = makeId('audit');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      ...entry,
      id,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `audit_logs/${id}`);
  }
}

export async function reviewRoomRequest(params: {
  requestId: string;
  decision: 'approved' | 'rejected';
  reviewerUid: string;
  reviewerEmail: string;
  reviewerRole: 'admin' | 'room_manager';
  reviewerNotes?: string;
}): Promise<void> {
  const reqRef = doc(db, 'room_requests', params.requestId);
  try {
    await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) {
        throw new Error('Room request does not exist.');
      }
      const reqData = reqSnap.data() as RoomRequest;
      if (reqData.status !== 'pending') {
        throw new Error(`Request is already ${reqData.status}.`);
      }

      if (params.decision === 'rejected') {
        tx.update(reqRef, {
          status: 'rejected',
          reviewerUid: params.reviewerUid,
          reviewerNotes: params.reviewerNotes?.trim() || 'Rejected by room manager.',
          updatedAt: serverTimestamp(),
        });
        return;
      }

      // Approving: verify room capacity and atomic room_day_locks overlap check
      const roomRef = doc(db, 'rooms', reqData.roomId);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) {
        throw new Error('Target room not found.');
      }
      const room = roomSnap.data() as Room;
      if (!room.isActive || !room.availabilityConfirmed || !room.capacityVerified) {
        throw new Error('Room availability and capacity must be confirmed by an admin before approving reservations.');
      }
      if (typeof room.verifiedCapacity === 'number' && reqData.expectedParticipants > room.verifiedCapacity) {
        throw new Error(`Expected participants (${reqData.expectedParticipants}) exceed verified room capacity (${room.verifiedCapacity}).`);
      }

      const lockId = `${reqData.roomId}_${reqData.date}`;
      const lockRef = doc(db, 'room_day_locks', lockId);
      const lockSnap = await tx.get(lockRef);
      const currentSlots = lockSnap.exists() ? ((lockSnap.data() as RoomDayLock).slots ?? []) : [];

      for (const slot of currentSlots) {
        if (intervalsOverlap(reqData.startMinutes, reqData.endMinutes, slot.startMinutes, slot.endMinutes)) {
          throw new Error(`Time slot overlaps with existing reservation: ${slot.publicLabel}.`);
        }
      }

      const reservationId = makeId('res');
      const resRef = doc(db, 'room_reservations', reservationId);
      const reservation: RoomReservation = {
        id: reservationId,
        roomId: reqData.roomId,
        roomNumber: reqData.roomNumber,
        date: reqData.date,
        startTime: reqData.startTime,
        endTime: reqData.endTime,
        startMinutes: reqData.startMinutes,
        endMinutes: reqData.endMinutes,
        reservationType: 'student_booking',
        publicLabel: `Approved Booking: ${reqData.purpose.slice(0, 60)}`,
        requestId: reqData.id,
        status: 'approved',
        approvedByUid: params.reviewerUid,
      };

      tx.set(resRef, {
        ...reservation,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(lockRef, {
        roomId: reqData.roomId,
        date: reqData.date,
        slots: [
          ...currentSlots,
          {
            reservationId,
            startMinutes: reqData.startMinutes,
            endMinutes: reqData.endMinutes,
            publicLabel: reservation.publicLabel,
          },
        ],
        updatedAt: serverTimestamp(),
      });

      tx.update(reqRef, {
        status: 'approved',
        reviewerUid: params.reviewerUid,
        reviewerNotes: params.reviewerNotes?.trim() || 'Approved.',
        updatedAt: serverTimestamp(),
      });
    });

    await writeAuditLog({
      actorUid: params.reviewerUid,
      actorEmail: params.reviewerEmail,
      actorRole: params.reviewerRole,
      action: params.decision === 'approved' ? 'APPROVE_ROOM_REQUEST' : 'REJECT_ROOM_REQUEST',
      entityType: 'room_request',
      entityId: params.requestId,
      summary: `${params.decision === 'approved' ? 'Approved' : 'Rejected'} room request ${params.requestId}.`,
      reason: params.reviewerNotes,
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `room_requests/${params.requestId}`);
  }
}

export async function createAdminRoomBlock(params: {
  roomId: string;
  roomNumber: string;
  date: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  reservationType: ReservationType;
  publicLabel: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'room_manager';
}): Promise<void> {
  const lockId = `${params.roomId}_${params.date}`;
  const lockRef = doc(db, 'room_day_locks', lockId);
  const reservationId = makeId('res');
  const resRef = doc(db, 'room_reservations', reservationId);

  try {
    await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(lockRef);
      const currentSlots = lockSnap.exists() ? ((lockSnap.data() as RoomDayLock).slots ?? []) : [];
      for (const slot of currentSlots) {
        if (intervalsOverlap(params.startMinutes, params.endMinutes, slot.startMinutes, slot.endMinutes)) {
          throw new Error(`Overlaps existing reservation: ${slot.publicLabel}.`);
        }
      }

      const reservation: RoomReservation = {
        id: reservationId,
        roomId: params.roomId,
        roomNumber: params.roomNumber,
        date: params.date,
        startTime: params.startTime,
        endTime: params.endTime,
        startMinutes: params.startMinutes,
        endMinutes: params.endMinutes,
        reservationType: params.reservationType,
        publicLabel: params.publicLabel.trim(),
        status: 'approved',
        approvedByUid: params.actorUid,
      };

      tx.set(resRef, {
        ...reservation,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(lockRef, {
        roomId: params.roomId,
        date: params.date,
        slots: [
          ...currentSlots,
          {
            reservationId,
            startMinutes: params.startMinutes,
            endMinutes: params.endMinutes,
            publicLabel: reservation.publicLabel,
          },
        ],
        updatedAt: serverTimestamp(),
      });
    });

    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'CREATE_ROOM_RESERVATION',
      entityType: 'room_reservation',
      entityId: reservationId,
      summary: `Blocked Room ${params.roomNumber} on ${params.date} (${params.startTime}-${params.endTime}): ${params.publicLabel}.`,
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `room_reservations/${reservationId}`);
  }
}

export async function cancelRoomReservation(params: {
  reservationId: string;
  cancellationReason: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'room_manager';
}): Promise<void> {
  const resRef = doc(db, 'room_reservations', params.reservationId);
  try {
    await runTransaction(db, async (tx) => {
      const resSnap = await tx.get(resRef);
      if (!resSnap.exists()) throw new Error('Reservation not found.');
      const resData = resSnap.data() as RoomReservation;
      if (resData.status === 'cancelled') throw new Error('Reservation is already cancelled.');

      const lockRef = doc(db, 'room_day_locks', `${resData.roomId}_${resData.date}`);
      const lockSnap = await tx.get(lockRef);

      tx.update(resRef, {
        status: 'cancelled',
        cancellationReason: params.cancellationReason.trim(),
        updatedAt: serverTimestamp(),
      });

      if (lockSnap.exists()) {
        const currentSlots = (lockSnap.data() as RoomDayLock).slots ?? [];
        tx.set(lockRef, {
          roomId: resData.roomId,
          date: resData.date,
          slots: currentSlots.filter((s) => s.reservationId !== params.reservationId),
          updatedAt: serverTimestamp(),
        });
      }

      if (resData.requestId) {
        tx.update(doc(db, 'room_requests', resData.requestId), {
          status: 'cancelled',
          reviewerUid: params.actorUid,
          reviewerNotes: `Cancelled: ${params.cancellationReason.trim()}`,
          updatedAt: serverTimestamp(),
        });
      }
    });

    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'CANCEL_ROOM_RESERVATION',
      entityType: 'room_reservation',
      entityId: params.reservationId,
      summary: `Cancelled room reservation ${params.reservationId}.`,
      reason: params.cancellationReason,
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `room_reservations/${params.reservationId}`);
  }
}

export async function updateRoomVerification(params: {
  room: Room;
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'room_manager';
}): Promise<void> {
  try {
    await setDoc(
      doc(db, 'rooms', params.room.id),
      {
        ...params.room,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'UPDATE_ROOM',
      entityType: 'room',
      entityId: params.room.id,
      summary: `Updated Room ${params.room.roomNumber} (capacity: ${params.room.verifiedCapacity ?? 'unverified'}, confirmed: ${params.room.availabilityConfirmed}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${params.room.id}`);
  }
}

export async function upsertClassSchedule(params: {
  schedule: ClassSchedule;
  isNew: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const ref = doc(db, 'class_schedules', params.schedule.id);
  try {
    if (params.isNew) {
      await setDoc(ref, {
        ...params.schedule,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          ...params.schedule,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: params.isNew ? 'CREATE_CLASS_SCHEDULE' : 'UPDATE_CLASS_SCHEDULE',
      entityType: 'class_schedule',
      entityId: params.schedule.id,
      summary: `${params.isNew ? 'Added' : 'Updated'} ${params.schedule.courseCode} (${params.schedule.sectionLabel}) on ${params.schedule.dayOfWeek} Room ${params.schedule.roomNumber}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `class_schedules/${params.schedule.id}`);
  }
}

export async function deleteClassSchedule(params: {
  scheduleId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await deleteDoc(doc(db, 'class_schedules', params.scheduleId));
    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: 'DELETE_CLASS_SCHEDULE',
      entityType: 'class_schedule',
      entityId: params.scheduleId,
      summary: params.summary,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `class_schedules/${params.scheduleId}`);
  }
}

export async function toggleSemesterRoutinePublish(params: {
  semesterId: string;
  routinePublished: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'semesters', params.semesterId), {
      routinePublished: params.routinePublished,
      lastUpdatedDisplay: new Date().toISOString().slice(0, 10),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: 'TOGGLE_ROUTINE_PUBLISH',
      entityType: 'semester',
      entityId: params.semesterId,
      summary: `${params.routinePublished ? 'Published' : 'Unpublished'} routine for semester ${params.semesterId}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `semesters/${params.semesterId}`);
  }
}

export async function upsertFacultyRecord(params: {
  faculty: FacultyPublic;
  privateInfo?: FacultyPrivate;
  isNew: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const pubRef = doc(db, 'faculty', params.faculty.id);
  const facultyData = Object.fromEntries(
    Object.entries(params.faculty).filter(([, value]) => value !== undefined),
  );
  try {
    if (params.isNew) {
      await setDoc(pubRef, {
        ...facultyData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        pubRef,
        {
          ...facultyData,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }

    if (params.privateInfo) {
      await setDoc(
        doc(db, 'faculty_private', params.faculty.id),
        {
          ...params.privateInfo,
          updatedAt: serverTimestamp(),
          ...(params.isNew ? { createdAt: serverTimestamp() } : {}),
        },
        { merge: true },
      );
    }

    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: params.isNew ? 'CREATE_FACULTY' : 'UPDATE_FACULTY',
      entityType: 'faculty',
      entityId: params.faculty.id,
      summary: `${params.isNew ? 'Created' : 'Updated'} faculty ${params.faculty.fullName} (${params.faculty.initials}), publicContactVisible=${params.faculty.publicContactVisible}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `faculty/${params.faculty.id}`);
  }
}

export async function resolveCalendarConflict(params: {
  chosenEventId: string;
  rejectedEventId: string;
  resolutionNote: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'academic_events', params.chosenEventId), {
      hasConflict: false,
      isPublished: true,
      verificationStatus: 'verified',
      conflictNote: params.resolutionNote,
      verifiedBy: params.actorEmail,
      verifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'academic_events', params.rejectedEventId), {
      hasConflict: false,
      isPublished: false,
      verificationStatus: 'rejected',
      conflictNote: `Superseded in favor of ${params.chosenEventId}: ${params.resolutionNote}`,
      verifiedBy: params.actorEmail,
      verifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'imported_records', `imp-${params.chosenEventId}`), {
      verificationStatus: 'verified',
      conflictDetails: `Resolved & published: ${params.resolutionNote}`,
      reviewedBy: params.actorEmail,
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'imported_records', `imp-${params.rejectedEventId}`), {
      verificationStatus: 'rejected',
      conflictDetails: `Marked superseded during conflict resolution: ${params.resolutionNote}`,
      reviewedBy: params.actorEmail,
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: 'RESOLVE_CALENDAR_CONFLICT',
      entityType: 'academic_event',
      entityId: params.chosenEventId,
      summary: `Resolved Spring 2027 commencement date conflict; published ${params.chosenEventId} and archived ${params.rejectedEventId}.`,
      reason: params.resolutionNote,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'academic_events/conflict_resolution');
  }
}

export async function upsertAcademicEvent(params: {
  event: AcademicEvent;
  isNew: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const ref = doc(db, 'academic_events', params.event.id);
  try {
    if (params.isNew) {
      await setDoc(ref, {
        ...params.event,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          ...params.event,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: params.isNew ? 'CREATE_CALENDAR_EVENT' : 'UPDATE_CALENDAR_EVENT',
      entityType: 'academic_event',
      entityId: params.event.id,
      summary: `${params.isNew ? 'Created' : 'Updated'} event "${params.event.title}" (${params.event.dateDisplay}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `academic_events/${params.event.id}`);
  }
}

export async function fetchAdminDashboardRecords(): Promise<{
  importedRecords: ImportedRecord[];
  facultyPrivate: FacultyPrivate[];
  routineReports: RoutineReport[];
  auditLogs: AuditLog[];
  users: UserProfile[];
}> {
  try {
    const [impSnap, privSnap, repSnap, auditSnap, usersSnap] = await Promise.all([
      getDocs(query(collection(db, 'imported_records'), limit(300))),
      getDocs(query(collection(db, 'faculty_private'), limit(200))),
      getDocs(query(collection(db, 'routine_reports'), limit(100))),
      getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(60))),
      getDocs(query(collection(db, 'users'), limit(200))),
    ]);

    return {
      importedRecords: !impSnap.empty
        ? impSnap.docs.map((d) => d.data() as ImportedRecord)
        : IMPORTED_RECORDS_SEED,
      facultyPrivate: !privSnap.empty
        ? privSnap.docs.map((d) => d.data() as FacultyPrivate)
        : FACULTY_PRIVATE_SEED,
      routineReports: repSnap.docs.map((d) => d.data() as RoutineReport),
      auditLogs: auditSnap.docs.map((d) => d.data() as AuditLog),
      users: usersSnap.docs.map((d) => d.data() as UserProfile),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function updateImportedRecordStatus(params: {
  record: ImportedRecord;
  status: 'verified' | 'rejected';
  notes?: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'imported_records', params.record.id), {
      verificationStatus: params.status,
      ...(params.notes ? { conflictDetails: params.notes } : {}),
      reviewedBy: params.actorEmail,
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (params.record.targetCollection === 'class_schedules' && params.record.targetId) {
      await updateDoc(doc(db, 'class_schedules', params.record.targetId), {
        verificationStatus: params.status === 'verified' ? 'verified' : 'flagged',
        isPublished: params.status === 'verified',
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: 'VERIFY_IMPORTED_RECORD',
      entityType: 'imported_record',
      entityId: params.record.id,
      summary: `Marked imported record ${params.record.id} as ${params.status}.`,
      reason: params.notes,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `imported_records/${params.record.id}`);
  }
}

export async function submitRoutineReport(params: {
  reporterUid: string;
  reporterEmail: string;
  scheduleId?: string;
  sectionLabel?: string;
  courseCode?: string;
  issueDescription: string;
}): Promise<void> {
  const id = makeId('rep');
  try {
    await setDoc(doc(db, 'routine_reports', id), {
      id,
      reporterUid: params.reporterUid,
      reporterEmail: params.reporterEmail,
      ...(params.scheduleId ? { scheduleId: params.scheduleId } : {}),
      ...(params.sectionLabel ? { sectionLabel: params.sectionLabel } : {}),
      ...(params.courseCode ? { courseCode: params.courseCode } : {}),
      issueDescription: params.issueDescription.trim(),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `routine_reports/${id}`);
  }
}

export async function updateRoutineReportStatus(params: {
  reportId: string;
  status: 'reviewed' | 'resolved' | 'dismissed';
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'routine_reports', params.reportId), {
      status: params.status,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: 'UPDATE_ROUTINE_REPORT',
      entityType: 'routine_report',
      entityId: params.reportId,
      summary: `Marked routine issue report ${params.reportId} as ${params.status}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `routine_reports/${params.reportId}`);
  }
}

export async function setUserRoleByAdmin(params: {
  targetUser: UserProfile;
  newRole: UserRole;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', params.targetUser.uid), {
      role: params.newRole,
      updatedAt: serverTimestamp(),
    });
    if (params.newRole === 'admin') {
      await setDoc(doc(db, 'admins', params.targetUser.uid), {
        uid: params.targetUser.uid,
        email: params.targetUser.email,
        grantedBy: params.actorUid,
        createdAt: serverTimestamp(),
      });
      await deleteDoc(doc(db, 'room_managers', params.targetUser.uid));
    } else if (params.newRole === 'room_manager') {
      await setDoc(doc(db, 'room_managers', params.targetUser.uid), {
        uid: params.targetUser.uid,
        email: params.targetUser.email,
        grantedBy: params.actorUid,
        createdAt: serverTimestamp(),
      });
      await deleteDoc(doc(db, 'admins', params.targetUser.uid));
    } else {
      await deleteDoc(doc(db, 'admins', params.targetUser.uid));
      await deleteDoc(doc(db, 'room_managers', params.targetUser.uid));
    }
    await writeAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'admin',
      action: 'UPDATE_USER_ROLE',
      entityType: 'user',
      entityId: params.targetUser.uid,
      summary: `Changed role of ${params.targetUser.email} to ${params.newRole}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.targetUser.uid}`);
  }
}

function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (value && typeof value === 'object' && value.constructor === Object) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out;
  }
  return value;
}

export async function syncSourceDocumentsToFirestore(actorUid: string, actorEmail: string): Promise<number> {
  const operations: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];

  for (const d of DATA_SOURCES_SEED) {
    operations.push({ col: 'data_sources', id: d.id, data: { ...d, importedAt: serverTimestamp() } });
  }
  for (const d of DEPARTMENTS_SEED) {
    operations.push({ col: 'departments', id: d.id, data: { ...d, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const s of SEMESTERS_SEED) {
    operations.push({ col: 'semesters', id: s.id, data: { ...s, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const sec of SECTIONS_SEED) {
    operations.push({ col: 'sections', id: sec.id, data: { ...sec, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const c of COURSES_SEED) {
    operations.push({ col: 'courses', id: c.id, data: { ...c, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const f of FACULTY_PUBLIC_SEED) {
    operations.push({ col: 'faculty', id: f.id, data: { ...f, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const fp of FACULTY_PRIVATE_SEED) {
    operations.push({ col: 'faculty_private', id: fp.facultyId, data: { ...fp, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const r of ROOMS_SEED) {
    operations.push({ col: 'rooms', id: r.id, data: { ...r, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const sched of CLASS_SCHEDULES_SEED) {
    operations.push({ col: 'class_schedules', id: sched.id, data: { ...sched, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const ev of ACADEMIC_EVENTS_SEED) {
    operations.push({ col: 'academic_events', id: ev.id, data: { ...ev, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }
  for (const imp of IMPORTED_RECORDS_SEED) {
    operations.push({ col: 'imported_records', id: imp.id, data: { ...imp, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } });
  }

  try {
    const CHUNK = 400;
    for (let i = 0; i < operations.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const op of operations.slice(i, i + CHUNK)) {
        batch.set(doc(db, op.col, op.id), stripUndefined(op.data) as Record<string, unknown>, { merge: true });
      }
      await batch.commit();
    }

    await writeAuditLog({
      actorUid,
      actorEmail,
      actorRole: 'admin',
      action: 'SYNC_SOURCE_DOCUMENTS',
      entityType: 'data_source',
      entityId: 'spring-2027-import',
      summary: `Synchronized ${operations.length} source records from CSE Class Routine and Spring 2027 Registration Package to Firestore.`,
    });
    return operations.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_sync_source_documents');
  }
}

// ---------------------------------------------------------------------------
// Admin file-upload import (merge/upsert; never deletes existing data)
// ---------------------------------------------------------------------------

export interface ImportApplyResult {
  created: number;
  updated: number;
  flagged: number;
  byCollection: Record<string, { created: number; updated: number }>;
}

type DocData = Record<string, unknown>;

async function fetchCollectionMap(col: string, max = 2000): Promise<Map<string, DocData>> {
  const snap = await getDocs(query(collection(db, col), limit(max)));
  const map = new Map<string, DocData>();
  snap.docs.forEach((d) => map.set(d.id, d.data() as DocData));
  return map;
}

/**
 * Merge an import preview into Firestore.
 *
 * Safety properties:
 * - Upsert only (merge: true). Nothing is ever deleted by an import.
 * - Existing documents are matched by natural key (course code, faculty
 *   initials, schedule day/slot/room/section/course, event title+date) and
 *   updated in place under their existing IDs, so re-uploads and overlaps
 *   with the seeded Spring 2027 data update instead of duplicating.
 * - Admin-verified fields are never clobbered: room capacity/availability,
 *   faculty public-contact visibility/photo/desk, private contacts already
 *   on file, department status/leadership, the current-semester flag, and
 *   verified statuses are preserved.
 * - Rules require createdAt == request.time on create and an unchanged
 *   createdAt on update, so existence is checked first and createdAt is
 *   only sent for new documents.
 * - Low-confidence rows land in imported_records (Data Verification).
 */
export async function applyImport(
  preview: ImportPreview,
  actorUid: string,
  actorEmail: string,
  onProgress?: (done: number, total: number) => void,
): Promise<ImportApplyResult> {
  try {
    const [
      existingDepartments, existingSemesters, existingSections, existingCourses,
      existingFaculty, existingPrivate, existingRooms, existingSchedules,
      existingEvents, existingFlagged,
    ] = await Promise.all([
      fetchCollectionMap('departments'),
      fetchCollectionMap('semesters'),
      fetchCollectionMap('sections'),
      fetchCollectionMap('courses'),
      fetchCollectionMap('faculty'),
      fetchCollectionMap('faculty_private'),
      fetchCollectionMap('rooms'),
      fetchCollectionMap('class_schedules'),
      fetchCollectionMap('academic_events'),
      fetchCollectionMap('imported_records'),
    ]);

    // Natural-key lookups for ID remapping onto existing documents.
    const courseIdByCode = new Map<string, string>();
    existingCourses.forEach((data, id) => {
      const code = String(data.code ?? '').toUpperCase();
      if (code && !courseIdByCode.has(code)) courseIdByCode.set(code, id);
    });
    const facultyIdByInitials = new Map<string, string>();
    existingFaculty.forEach((data, id) => {
      const initials = String(data.initials ?? '').toUpperCase();
      if (initials && !facultyIdByInitials.has(initials)) facultyIdByInitials.set(initials, id);
    });
    const scheduleKey = (s: DocData) => [
      s.semesterId, s.dayOfWeek, s.slotIndex, s.roomId, s.sectionLabel,
      String(s.courseCode ?? '').replace(/\s+/g, '').toUpperCase(),
    ].join('|');
    const scheduleIdByKey = new Map<string, string>();
    existingSchedules.forEach((data, id) => scheduleIdByKey.set(scheduleKey(data), id));
    const eventKey = (e: DocData) => `${String(e.title ?? '').toLowerCase()}|${e.startDate}`;
    const eventIdByKey = new Map<string, string>();
    existingEvents.forEach((data, id) => eventIdByKey.set(eventKey(data), id));

    const courseIdRemap = new Map<string, string>();
    const facultyIdRemap = new Map<string, string>();

    interface Op { col: string; id: string; data: DocData; exists: boolean }
    const ops: Op[] = [];
    const push = (col: string, id: string, data: DocData, existing: Map<string, DocData>) => {
      ops.push({ col, id, data, exists: existing.has(id) });
    };

    for (const dept of preview.departments) {
      const existing = existingDepartments.get(dept.id);
      const data: DocData = { ...dept };
      if (existing) {
        // Keep admin-curated department details.
        delete data.name; delete data.status; delete data.isActive; delete data.shortName;
      }
      push('departments', dept.id, data, existingDepartments);
    }
    for (const semester of preview.semesters) {
      const existing = existingSemesters.get(semester.id);
      const data: DocData = { ...semester };
      if (existing) {
        delete data.isCurrent;
        if (existing.routinePublished === true) data.routinePublished = true;
        if (existing.isPublished === true) data.isPublished = true;
      }
      push('semesters', semester.id, data, existingSemesters);
    }
    for (const section of preview.sections) {
      push('sections', section.id, { ...section }, existingSections);
    }
    for (const course of preview.courses) {
      const targetId = courseIdByCode.get(course.code.toUpperCase()) ?? course.id;
      courseIdRemap.set(course.id, targetId);
      const existing = existingCourses.get(targetId);
      const data: DocData = { ...course, id: targetId };
      if (existing) {
        if (!course.title) delete data.title;
        if (course.credits === undefined) delete data.credits;
        if (!course.prerequisites) delete data.prerequisites;
        if (existing.verificationStatus === 'verified') data.verificationStatus = 'verified';
        // Keep the original package context of an existing course.
        delete data.packageContext;
      }
      push('courses', targetId, data, existingCourses);
    }
    for (const faculty of preview.faculty) {
      const targetId = existingFaculty.has(faculty.id)
        ? faculty.id
        : (facultyIdByInitials.get(faculty.initials.toUpperCase()) ?? faculty.id);
      facultyIdRemap.set(faculty.id, targetId);
      const existing = existingFaculty.get(targetId);
      const data: DocData = { ...faculty, id: targetId };
      if (existing) {
        // Never reset contact visibility or admin-added profile fields.
        delete data.publicContactVisible;
        delete data.advisorContext;
        if (!faculty.designation) delete data.designation;
        if (existing.verificationStatus === 'verified') data.verificationStatus = 'verified';
        if (existing.isActive === false) delete data.isActive;
      }
      push('faculty', targetId, data, existingFaculty);
    }
    for (const priv of preview.facultyPrivate) {
      const targetId = facultyIdRemap.get(priv.facultyId) ?? priv.facultyId;
      const existing = existingPrivate.get(targetId);
      const data: DocData = { ...priv, facultyId: targetId };
      if (existing) {
        // Only fill in missing private contacts; never overwrite verified ones.
        if (existing.personalPhone) delete data.personalPhone;
        if (existing.personalEmail) delete data.personalEmail;
        if (!data.personalPhone && !data.personalEmail) continue;
      }
      push('faculty_private', targetId, data, existingPrivate);
    }
    for (const room of preview.rooms) {
      const existing = existingRooms.get(room.id);
      const data: DocData = { ...room };
      if (existing) {
        delete data.verifiedCapacity;
        delete data.capacityVerified;
        delete data.availabilityConfirmed;
        delete data.notes;
        if (existing.building) delete data.building;
        if (existing.isActive === false) delete data.isActive;
      }
      push('rooms', room.id, data, existingRooms);
    }
    for (const schedule of preview.schedules) {
      const data: DocData = { ...schedule };
      if (schedule.courseId && courseIdRemap.has(schedule.courseId)) {
        data.courseId = courseIdRemap.get(schedule.courseId);
      } else if (!schedule.courseId) {
        const byCode = courseIdByCode.get(schedule.courseCode.replace(/\s+/g, '').toUpperCase());
        if (byCode) data.courseId = byCode;
      }
      if (schedule.facultyId && facultyIdRemap.has(schedule.facultyId)) {
        data.facultyId = facultyIdRemap.get(schedule.facultyId);
      }
      const targetId = scheduleIdByKey.get(scheduleKey(data)) ?? schedule.id;
      data.id = targetId;
      const existing = existingSchedules.get(targetId);
      if (existing && existing.verificationStatus === 'verified' && schedule.verificationStatus !== 'verified') {
        // An uncertain re-import must not unpublish a verified class.
        delete data.isPublished;
        delete data.verificationStatus;
      }
      push('class_schedules', targetId, data, existingSchedules);
    }
    for (const event of preview.events) {
      const targetId = eventIdByKey.get(eventKey(event as unknown as DocData)) ?? event.id;
      const existing = existingEvents.get(targetId);
      const data: DocData = { ...event, id: targetId };
      if (existing) {
        if (existing.hasConflict === true) {
          // Preserve an unresolved calendar conflict for admin review.
          delete data.hasConflict; delete data.isPublished; delete data.verificationStatus;
        }
        if (existing.verificationStatus === 'verified') data.verificationStatus = 'verified';
      }
      push('academic_events', targetId, data, existingEvents);
    }
    for (const flagged of preview.flagged) {
      const data: DocData = { ...flagged };
      if (flagged.targetId && courseIdRemap.has(flagged.targetId)) data.targetId = courseIdRemap.get(flagged.targetId);
      if (flagged.targetId && facultyIdRemap.has(flagged.targetId)) data.targetId = facultyIdRemap.get(flagged.targetId);
      const existing = existingFlagged.get(flagged.id);
      if (existing && existing.verificationStatus !== 'pending') continue; // already reviewed
      push('imported_records', flagged.id, data, existingFlagged);
    }

    // Data source record (schema allows notes only for extra detail).
    const countsNote = [
      `Imported by ${actorEmail}`,
      `${preview.schedules.length} class entries`,
      `${preview.courses.length} courses`,
      `${preview.faculty.length} faculty`,
      `${preview.events.length} events`,
      `${preview.flagged.length} flagged for review`,
    ].join(', ');
    ops.push({
      col: 'data_sources',
      id: preview.dataSource.id,
      data: {
        ...preview.dataSource,
        notes: countsNote.slice(0, 400),
        importedAt: serverTimestamp(),
      },
      exists: false, // data_sources rules have no createdAt requirement
    });

    const result: ImportApplyResult = { created: 0, updated: 0, flagged: preview.flagged.length, byCollection: {} };
    const CHUNK = 400;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK)) {
        const payload: DocData = { ...op.data, updatedAt: serverTimestamp() };
        if (op.col === 'data_sources') delete payload.updatedAt;
        if (!op.exists && op.col !== 'data_sources') payload.createdAt = serverTimestamp();
        batch.set(doc(db, op.col, op.id), stripUndefined(payload) as DocData, { merge: true });
        const bucket = result.byCollection[op.col] ?? { created: 0, updated: 0 };
        if (op.exists) { bucket.updated += 1; result.updated += 1; }
        else { bucket.created += 1; result.created += 1; }
        result.byCollection[op.col] = bucket;
      }
      await batch.commit();
      onProgress?.(Math.min(i + CHUNK, ops.length), ops.length);
    }

    await writeAuditLog({
      actorUid,
      actorEmail,
      actorRole: 'admin',
      action: 'IMPORT_UPLOAD',
      entityType: 'data_source',
      entityId: preview.dataSource.id,
      summary: `Imported ${preview.kind} file "${preview.fileName}": ${result.created} created, ${result.updated} updated, ${result.flagged} flagged for review.`.slice(0, 400),
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_import_upload');
  }
}
