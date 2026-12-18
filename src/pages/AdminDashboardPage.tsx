import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Calendar,
  CalendarRange,
  Check,
  ClipboardList,
  Database,
  DoorOpen,
  FileCheck,
  GraduationCap,
  LayoutDashboard,
  Layers,
  Plus,
  RefreshCw,
  ScrollText,
  Settings,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { findConflictingCalendarEvents, EVENT_CATEGORY_LABELS } from '../lib/calendar';
import { ROUTINE_DAYS, ROUTINE_SLOTS, sortSectionLabels } from '../lib/routine';
import {
  detectScheduleConflict,
  isValidDateString,
  sanitizeCourseCode,
  validateTimeRange,
} from '../lib/validation';
import {
  cancelRoomReservation,
  createAdminRoomBlock,
  deleteClassSchedule,
  fetchAdminDashboardRecords,
  fetchAllRoomRequests,
  resolveCalendarConflict,
  reviewRoomRequest,
  setUserRoleByAdmin,
  syncSourceDocumentsToFirestore,
  toggleSemesterRoutinePublish,
  updateImportedRecordStatus,
  updateRoomVerification,
  updateRoutineReportStatus,
  upsertAcademicEvent,
  upsertClassSchedule,
  upsertFacultyRecord,
} from '../services/firestoreService';
import type {
  AcademicEvent,
  AuditLog,
  ClassSchedule,
  DayOfWeek,
  EventCategory,
  FacultyPrivate,
  FacultyPublic,
  ImportedRecord,
  ReservationType,
  Room,
  RoomRequest,
  RoutineReport,
  UserProfile,
  UserRole,
} from '../types/academic';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  Skeleton,
  Tabs,
  TabsContent,
  Textarea,
} from '../components/ui/primitives';

type Feedback = { type: 'ok' | 'err'; text: string } | null;

export function AdminDashboardPage() {
  const {
    firebaseUser,
    userProfile,
    signIn,
    bundle,
    refreshBundle,
    selectedDepartmentId,
    selectedSemesterId,
  } = useApp();

  const isAdmin = userProfile?.role === 'admin';
  const isPrivileged = userProfile?.role === 'admin' || userProfile?.role === 'room_manager';

  const [tab, setTab] = useState<string>('overview');
  const [catalogFocus, setCatalogFocus] = useState<string>('departments');
  const [deleteScheduleTarget, setDeleteScheduleTarget] = useState<ClassSchedule | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [syncingSeed, setSyncingSeed] = useState(false);

  const [allRequests, setAllRequests] = useState<RoomRequest[]>([]);
  const [importedRecords, setImportedRecords] = useState<ImportedRecord[]>([]);
  const [facultyPrivate, setFacultyPrivate] = useState<FacultyPrivate[]>([]);
  const [routineReports, setRoutineReports] = useState<RoutineReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  // Filters
  const [roomSearch, setRoomSearch] = useState('');
  const [routineSectionFilter, setRoutineSectionFilter] = useState('ALL');
  const [routineSearch, setRoutineSearch] = useState('');
  const [facultySearch, setFacultySearch] = useState('');
  const [verificationFilter, setVerificationFilter] = useState<string>('pending_all');

  // Dialog states
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomCapDraft, setRoomCapDraft] = useState('');
  const [roomCapVerifiedDraft, setRoomCapVerifiedDraft] = useState(false);
  const [roomAvailConfirmedDraft, setRoomAvailConfirmedDraft] = useState(false);
  const [roomActiveDraft, setRoomActiveDraft] = useState(true);
  const [roomNotesDraft, setRoomNotesDraft] = useState('');

  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockRoomId, setBlockRoomId] = useState('');
  const [blockDate, setBlockDate] = useState('2027-01-12');
  const [blockStart, setBlockStart] = useState('11:00');
  const [blockEnd, setBlockEnd] = useState('12:20');
  const [blockType, setBlockType] = useState<ReservationType>('admin_block');
  const [blockLabel, setBlockLabel] = useState('');

  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [reviewNotesById, setReviewNotesById] = useState<Record<string, string>>({});
  const [conflictResolutionNote, setConflictResolutionNote] = useState(
    'Confirmed official commencement date with Department of CSE & ACAD.',
  );

  // Schedule editor modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [schedSection, setSchedSection] = useState('1A');
  const [schedCourseCode, setSchedCourseCode] = useState('');
  const [schedCourseTitle, setSchedCourseTitle] = useState('');
  const [schedFacultyInitials, setSchedFacultyInitials] = useState('');
  const [schedRoomId, setSchedRoomId] = useState('');
  const [schedDay, setSchedDay] = useState<DayOfWeek>('SATURDAY');
  const [schedSlotIdx, setSchedSlotIdx] = useState<number>(1);
  const [schedIsLab, setSchedIsLab] = useState(false);
  const [schedPublished, setSchedPublished] = useState(true);

  // Event editor modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<EventCategory>('academic_activity');
  const [evStartDate, setEvStartDate] = useState('2027-01-15');
  const [evEndDate, setEvEndDate] = useState('2027-01-15');
  const [evDateDisplay, setEvDateDisplay] = useState('');
  const [evDescription, setEvDescription] = useState('');
  const [evPublished, setEvPublished] = useState(true);

  // Faculty editor modal
  const [facultyModalOpen, setFacultyModalOpen] = useState(false);
  const [editingFacultyId, setEditingFacultyId] = useState<string | null>(null);
  const [facFullName, setFacFullName] = useState('');
  const [facInitials, setFacInitials] = useState('');
  const [facDesignation, setFacDesignation] = useState('');
  const [facEmail, setFacEmail] = useState('');
  const [facPublicPhone, setFacPublicPhone] = useState('');
  const [facDeskNumber, setFacDeskNumber] = useState('');
  const [facPhotoUrl, setFacPhotoUrl] = useState('');
  const [facPublicVisible, setFacPublicVisible] = useState(false);
  const [facActive, setFacActive] = useState(true);
  const [facStatus, setFacStatus] = useState<'pending' | 'verified' | 'flagged'>('verified');

  const [busyAction, setBusyAction] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!isPrivileged) return;
    setLoadingAdmin(true);
    setAdminError(null);
    try {
      const reqs = await fetchAllRoomRequests();
      setAllRequests(reqs);
      if (isAdmin) {
        const dash = await fetchAdminDashboardRecords();
        setImportedRecords(dash.importedRecords);
        setFacultyPrivate(dash.facultyPrivate);
        setRoutineReports(dash.routineReports);
        setAuditLogs(dash.auditLogs);
        setUsers(dash.users);
      }
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to load management records.');
    } finally {
      setLoadingAdmin(false);
    }
  }, [isPrivileged, isAdmin]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const currentSemester = bundle?.semesters.find((s) => s.id === selectedSemesterId);
  const rooms = bundle?.rooms ?? [];
  const reservations = bundle?.reservations ?? [];
  const schedules = bundle?.schedules ?? [];
  const events = bundle?.events ?? [];
  const faculty = bundle?.faculty ?? [];

  const pendingRequests = useMemo(
    () => allRequests.filter((r) => r.status === 'pending'),
    [allRequests],
  );
  const confirmedRoomsCount = useMemo(
    () => rooms.filter((r) => r.isActive && r.capacityVerified && r.availabilityConfirmed).length,
    [rooms],
  );
  const pendingVerificationCount = useMemo(
    () => importedRecords.filter((r) => r.verificationStatus !== 'verified' && r.verificationStatus !== 'rejected').length,
    [importedRecords],
  );
  const openReportsCount = useMemo(
    () => routineReports.filter((r) => r.status === 'open').length,
    [routineReports],
  );

  const conflictingCommencement = useMemo(
    () => findConflictingCalendarEvents(events),
    [events],
  );

  const privateByFacultyId = useMemo(() => {
    const map = new Map<string, FacultyPrivate>();
    for (const fp of facultyPrivate) {
      map.set(fp.facultyId, fp);
    }
    return map;
  }, [facultyPrivate]);

  const sectionOptions = useMemo(() => {
    const set = new Set<string>(schedules.map((s) => s.sectionLabel).filter(Boolean));
    return sortSectionLabels(Array.from(set));
  }, [schedules]);

  if (!firebaseUser) {
    return (
      <Card className="max-w-lg mx-auto">
        <CardHeader>
          <CardTitle>Administrative Sign-In Required</CardTitle>
          <CardDescription>
            Sign in with an authorized administrator or room manager account to access the NUB Connect Console.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void signIn()}>Continue with Google</Button>
        </CardContent>
      </Card>
    );
  }

  if (!isPrivileged) {
    return (
      <Card className="max-w-lg mx-auto">
        <CardHeader>
          <CardTitle>Access Restricted</CardTitle>
          <CardDescription>
            Your account ({firebaseUser.email}) has the <span className="font-mono">{userProfile?.role ?? 'student'}</span> role.
            Only authorized administrators and room managers can access this workspace.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const actorRole: 'admin' | 'room_manager' = isAdmin ? 'admin' : 'room_manager';

  const handleSyncSourceDocs = async () => {
    if (!firebaseUser?.email) return;
    setSyncingSeed(true);
    setFeedback(null);
    try {
      const count = await syncSourceDocumentsToFirestore(firebaseUser.uid, firebaseUser.email);
      await refreshBundle();
      await loadAdminData();
      setFeedback({
        type: 'ok',
        text: `Synchronized ${count} verified and flagged source records to Firestore.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to synchronize source documents.',
      });
    } finally {
      setSyncingSeed(false);
    }
  };

  const handleReviewRequest = async (reqId: string, decision: 'approved' | 'rejected') => {
    if (!firebaseUser?.email) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      await reviewRoomRequest({
        requestId: reqId,
        decision,
        reviewerUid: firebaseUser.uid,
        reviewerEmail: firebaseUser.email,
        reviewerRole: actorRole,
        reviewerNotes: reviewNotesById[reqId],
      });
      await Promise.all([refreshBundle(), loadAdminData()]);
      setFeedback({
        type: 'ok',
        text: `Room request ${decision}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : `Failed to ${decision === 'approved' ? 'approve' : 'reject'} request.`,
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom || !firebaseUser?.email) return;
    const capNum = roomCapDraft.trim() ? Number(roomCapDraft.trim()) : null;
    if (capNum !== null && (!Number.isInteger(capNum) || capNum <= 0)) {
      setFeedback({ type: 'err', text: 'Verified capacity must be a positive whole number.' });
      return;
    }
    if (roomAvailConfirmedDraft && (!roomCapVerifiedDraft || !capNum)) {
      setFeedback({
        type: 'err',
        text: 'Please enter a verified capacity and mark capacity verified before confirming availability.',
      });
      return;
    }
    setBusyAction(true);
    setFeedback(null);
    try {
      await updateRoomVerification({
        room: {
          ...editingRoom,
          verifiedCapacity: capNum,
          capacityVerified: roomCapVerifiedDraft,
          availabilityConfirmed: roomAvailConfirmedDraft,
          isActive: roomActiveDraft,
          notes: roomNotesDraft.trim() || undefined,
        },
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
        actorRole,
      });
      setEditingRoom(null);
      await refreshBundle();
      await loadAdminData();
      setFeedback({ type: 'ok', text: `Room ${editingRoom.roomNumber} updated.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update room.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateAdminBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser?.email) return;
    const room = rooms.find((r) => r.id === blockRoomId);
    if (!room) {
      setFeedback({ type: 'err', text: 'Select a target room.' });
      return;
    }
    if (!isValidDateString(blockDate)) {
      setFeedback({ type: 'err', text: 'Enter a valid YYYY-MM-DD date.' });
      return;
    }
    const timeCheck = validateTimeRange(blockStart, blockEnd);
    if (!timeCheck.valid || timeCheck.startMinutes === undefined || timeCheck.endMinutes === undefined) {
      setFeedback({ type: 'err', text: timeCheck.error ?? 'Invalid time range.' });
      return;
    }
    if (!blockLabel.trim()) {
      setFeedback({ type: 'err', text: 'Provide a public label for the room block.' });
      return;
    }
    setBusyAction(true);
    setFeedback(null);
    try {
      await createAdminRoomBlock({
        roomId: room.id,
        roomNumber: room.roomNumber,
        date: blockDate,
        startTime: blockStart,
        endTime: blockEnd,
        startMinutes: timeCheck.startMinutes,
        endMinutes: timeCheck.endMinutes,
        reservationType: blockType,
        publicLabel: blockLabel,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
        actorRole,
      });
      setBlockModalOpen(false);
      setBlockLabel('');
      await Promise.all([refreshBundle(), loadAdminData()]);
      setFeedback({ type: 'ok', text: `Room ${room.roomNumber} reserved for ${blockDate}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to create room reservation.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleCancelReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetId || !firebaseUser?.email) return;
    if (!cancelReason.trim()) {
      setFeedback({ type: 'err', text: 'A cancellation reason is required.' });
      return;
    }
    setBusyAction(true);
    setFeedback(null);
    try {
      await cancelRoomReservation({
        reservationId: cancelTargetId,
        cancellationReason: cancelReason,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
        actorRole,
      });
      setCancelTargetId(null);
      setCancelReason('');
      await Promise.all([refreshBundle(), loadAdminData()]);
      setFeedback({ type: 'ok', text: 'Reservation cancelled and room lock released.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to cancel reservation.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleResolveConflict = async (chosenId: string, rejectedId: string) => {
    if (!firebaseUser?.email) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      await resolveCalendarConflict({
        chosenEventId: chosenId,
        rejectedEventId: rejectedId,
        resolutionNote: conflictResolutionNote.trim() || 'Resolved by Department of CSE admin.',
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
      });
      await Promise.all([refreshBundle(), loadAdminData()]);
      setFeedback({ type: 'ok', text: 'Spring 2027 commencement conflict resolved and published.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to resolve conflict.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const openScheduleModal = (existing?: ClassSchedule) => {
    if (existing) {
      setEditingScheduleId(existing.id);
      setSchedSection(existing.sectionLabel);
      setSchedCourseCode(existing.courseCode);
      setSchedCourseTitle(existing.courseTitle ?? '');
      setSchedFacultyInitials(existing.facultyInitials ?? '');
      setSchedRoomId(existing.roomId);
      setSchedDay(existing.dayOfWeek);
      setSchedSlotIdx(existing.slotIndex);
      setSchedIsLab(existing.isLab);
      setSchedPublished(existing.isPublished);
    } else {
      setEditingScheduleId(null);
      setSchedSection(sectionOptions[0] ?? '1A');
      setSchedCourseCode('');
      setSchedCourseTitle('');
      setSchedFacultyInitials('');
      setSchedRoomId(rooms[0]?.id ?? '');
      setSchedDay('SATURDAY');
      setSchedSlotIdx(1);
      setSchedIsLab(false);
      setSchedPublished(true);
    }
    setScheduleModalOpen(true);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser?.email) return;
    const room = rooms.find((r) => r.id === schedRoomId);
    const slot = ROUTINE_SLOTS.find((s) => s.slotIndex === schedSlotIdx);
    const code = sanitizeCourseCode(schedCourseCode);
    if (!room || !slot || !code || !schedSection.trim()) {
      setFeedback({ type: 'err', text: 'Course code, section, room, and slot are required.' });
      return;
    }

    const scheduleId = editingScheduleId ?? `sched-manual-${Date.now()}`;
    const conflict = detectScheduleConflict(
      {
        id: scheduleId,
        semesterId: selectedSemesterId,
        dayOfWeek: schedDay,
        slotIndex: schedSlotIdx,
        roomId: room.id,
        sectionLabel: schedSection.trim().toUpperCase(),
        facultyInitials: schedFacultyInitials.trim().toUpperCase() || undefined,
      },
      schedules,
    );
    if (conflict) {
      setFeedback({ type: 'err', text: conflict });
      return;
    }

    const matchedFac = faculty.find(
      (f) => f.initials.toUpperCase() === schedFacultyInitials.trim().toUpperCase(),
    );

    const payload: ClassSchedule = {
      id: scheduleId,
      departmentId: selectedDepartmentId,
      semesterId: selectedSemesterId,
      sectionLabel: schedSection.trim().toUpperCase(),
      courseCode: code,
      courseTitle: schedCourseTitle.trim() || undefined,
      isLab: schedIsLab,
      facultyId: matchedFac?.id,
      facultyInitials: schedFacultyInitials.trim().toUpperCase() || undefined,
      facultyName: matchedFac?.fullName,
      roomId: room.id,
      roomNumber: room.roomNumber,
      dayOfWeek: schedDay,
      slotIndex: slot.slotIndex,
      startTime: slot.startTime,
      endTime: slot.endTime,
      timeLabel: slot.timeLabel,
      isPublished: schedPublished,
      verificationStatus: 'verified',
      sourceDocument: 'Admin Console Entry',
    };

    setBusyAction(true);
    setFeedback(null);
    try {
      await upsertClassSchedule({
        schedule: payload,
        isNew: !editingScheduleId,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
      });
      setScheduleModalOpen(false);
      await Promise.all([refreshBundle(), loadAdminData()]);
      setFeedback({ type: 'ok', text: `Saved ${code} for Section ${payload.sectionLabel}.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save schedule.' });
    } finally {
      setBusyAction(false);
    }
  };

  const openEventModal = (existing?: AcademicEvent) => {
    if (existing) {
      setEditingEventId(existing.id);
      setEvTitle(existing.title);
      setEvCategory(existing.category);
      setEvStartDate(existing.startDate);
      setEvEndDate(existing.endDate);
      setEvDateDisplay(existing.dateDisplay);
      setEvDescription(existing.description ?? '');
      setEvPublished(existing.isPublished);
    } else {
      setEditingEventId(null);
      setEvTitle('');
      setEvCategory('academic_activity');
      setEvStartDate('2027-01-15');
      setEvEndDate('2027-01-15');
      setEvDateDisplay('15 January 2027');
      setEvDescription('');
      setEvPublished(true);
    }
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser?.email) return;
    if (!evTitle.trim() || !isValidDateString(evStartDate) || !isValidDateString(evEndDate) || evEndDate < evStartDate) {
      setFeedback({ type: 'err', text: 'Provide a valid title and date range (end date >= start date).' });
      return;
    }
    const id = editingEventId ?? `cal-admin-${Date.now()}`;
    const payload: AcademicEvent = {
      id,
      departmentId: selectedDepartmentId,
      semesterId: selectedSemesterId,
      title: evTitle.trim(),
      category: evCategory,
      startDate: evStartDate,
      endDate: evEndDate,
      dateDisplay: evDateDisplay.trim() || evStartDate,
      description: evDescription.trim() || undefined,
      sourceContext: 'ADMIN',
      sourceDocument: 'Admin Console Entry',
      hasConflict: false,
      isPublished: evPublished,
      verificationStatus: 'verified',
      verifiedBy: firebaseUser.email,
    };

    setBusyAction(true);
    setFeedback(null);
    try {
      await upsertAcademicEvent({
        event: payload,
        isNew: !editingEventId,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
      });
      setEventModalOpen(false);
      await Promise.all([refreshBundle(), loadAdminData()]);
      setFeedback({ type: 'ok', text: `Saved academic event "${payload.title}".` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save event.' });
    } finally {
      setBusyAction(false);
    }
  };

  const openFacultyModal = (existing?: FacultyPublic) => {
    if (existing) {
      setEditingFacultyId(existing.id);
      setFacFullName(existing.fullName);
      setFacInitials(existing.initials);
      setFacDesignation(existing.designation ?? '');
      setFacEmail(existing.officialEmail ?? '');
      setFacPublicPhone(existing.publicPhone ?? '');
      setFacDeskNumber(existing.deskNumber ?? '');
      setFacPhotoUrl(existing.photoUrl ?? '');
      setFacPublicVisible(existing.publicContactVisible);
      setFacActive(existing.isActive);
      setFacStatus(existing.verificationStatus);
    } else {
      setEditingFacultyId(null);
      setFacFullName('');
      setFacInitials('');
      setFacDesignation('');
      setFacEmail('');
      setFacPublicPhone('');
      setFacDeskNumber('');
      setFacPhotoUrl('');
      setFacPublicVisible(false);
      setFacActive(true);
      setFacStatus('verified');
    }
    setFacultyModalOpen(true);
  };

  const handleSaveFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser?.email) return;
    if (!facFullName.trim() || !facInitials.trim()) {
      setFeedback({ type: 'err', text: 'Faculty full name and initials are required.' });
      return;
    }
    const existing = editingFacultyId ? faculty.find((f) => f.id === editingFacultyId) : undefined;
    const id = editingFacultyId ?? `fac-admin-${Date.now()}`;
    const payload: FacultyPublic = {
      id,
      departmentId: existing?.departmentId ?? selectedDepartmentId,
      fullName: facFullName.trim(),
      initials: facInitials.trim().toUpperCase(),
      designation: facDesignation.trim() || undefined,
      officialEmail: facEmail.trim() || undefined,
      publicPhone: facPublicPhone.trim() || undefined,
      deskNumber: facDeskNumber.trim() || undefined,
      photoUrl: facPhotoUrl.trim() || undefined,
      publicContactVisible: facPublicVisible,
      advisorContext: existing?.advisorContext ?? 'ADMIN_ADDED',
      idRange: existing?.idRange,
      verificationStatus: facStatus,
      isActive: facActive,
      sourceDocument: existing?.sourceDocument ?? 'Admin Console Entry',
      sourcePage: existing?.sourcePage,
    };

    setBusyAction(true);
    setFeedback(null);
    try {
      await upsertFacultyRecord({
        faculty: payload,
        isNew: !editingFacultyId,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
      });
      setFacultyModalOpen(false);
      await Promise.all([refreshBundle(), loadAdminData()]);
      setFeedback({ type: 'ok', text: `Saved faculty record for ${payload.fullName}.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save faculty record.' });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="page-heading flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="eyebrow">NUB Connect Admin</p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Admin Console
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Signed in as {firebaseUser.email} · Role:{' '}
            <Badge variant="default" className="uppercase">{userProfile?.role}</Badge>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadAdminData()} disabled={loadingAdmin}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          {isAdmin && (
            <Button
              size="sm"
              variant={bundle?.isFirestoreSeeded ? 'outline' : 'default'}
              onClick={() => void handleSyncSourceDocs()}
              disabled={syncingSeed}
            >
              <Database className="h-4 w-4" />
              {syncingSeed
                ? 'Syncing...'
                : bundle?.isFirestoreSeeded
                  ? 'Re-Sync Source Documents'
                  : 'Sync Source Documents to Firestore'}
            </Button>
          )}
        </div>
      </div>

      {isAdmin && !bundle?.isFirestoreSeeded && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-slate-800">
            <span className="font-semibold">Firestore initial sync pending:</span> Click{' '}
            <span className="font-semibold">Sync Source Documents to Firestore</span> to write the verified CSE Spring 2027 source records and conflict queues to the live database.
          </div>
          <Button size="sm" onClick={() => void handleSyncSourceDocs()} disabled={syncingSeed}>
            Sync Now
          </Button>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {adminError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {adminError}
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab} className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start lg:gap-6">
        <aside className="mb-6 lg:sticky lg:top-24 lg:mb-0" aria-label="Admin sections">
          <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 lg:flex-col lg:overflow-visible">
            {(
              [
                { label: 'Overview', icon: LayoutDashboard, tab: 'overview', show: true },
                { label: 'Departments', icon: Building2, tab: 'catalog', focus: 'departments', show: isAdmin },
                { label: 'Semesters', icon: CalendarRange, tab: 'catalog', focus: 'semesters', show: isAdmin },
                { label: 'Sections', icon: Layers, tab: 'catalog', focus: 'sections', show: isAdmin },
                { label: 'Courses', icon: BookOpen, tab: 'catalog', focus: 'courses', show: isAdmin },
                { label: 'Class Routines', icon: ClipboardList, tab: 'routine', show: isAdmin },
                { label: 'Faculty Management', icon: GraduationCap, tab: 'faculty', show: isAdmin },
                { label: 'Room Management', icon: DoorOpen, tab: 'rooms', focus: 'room-management', show: true },
                { label: 'Room Requests', icon: ClipboardList, tab: 'rooms', focus: 'room-requests', show: true, badge: pendingRequests.length },
                { label: 'Academic Calendar', icon: Calendar, tab: 'calendar', show: isAdmin },
                { label: 'Data Verification', icon: FileCheck, tab: 'verification', show: isAdmin, badge: pendingVerificationCount },
                { label: 'User Management', icon: Users, tab: 'users', focus: 'user-management', show: isAdmin },
                { label: 'Audit Logs', icon: ScrollText, tab: 'users', focus: 'audit-logs', show: isAdmin },
                { label: 'Settings', icon: Settings, tab: 'settings', show: isAdmin },
              ] as Array<{
                label: string;
                icon: typeof LayoutDashboard;
                tab: string;
                focus?: string;
                show: boolean;
                badge?: number;
              }>
            )
              .filter((item) => item.show)
              .map((item) => {
                const Icon = item.icon;
                const isCurrent =
                  tab === item.tab && (!item.focus || catalogFocus === item.focus || item.tab === 'rooms' || item.tab === 'users');
                return (
                  <button
                    key={item.label}
                    type="button"
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => {
                      setTab(item.tab);
                      if (item.focus) {
                        setCatalogFocus(item.focus);
                        window.setTimeout(() => {
                          document
                            .getElementById(`admin-${item.focus}`)
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 80);
                      }
                    }}
                    className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:w-full ${
                      isCurrent
                        ? 'bg-blue-50 font-semibold text-blue-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1 text-left">{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                        {item.badge}
                      </Badge>
                    )}
                  </button>
                );
              })}
          </nav>
          {!isAdmin && (
            <p className="mt-3 hidden rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-500 lg:block">
              Room manager access: room management and booking requests. Full academic data
              management requires an administrator account.
            </p>
          )}
        </aside>

        <div className="min-w-0 space-y-6">

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {(
              [
                {
                  label: 'Departments',
                  value: bundle?.departments.length ?? 0,
                  hint: `${bundle?.departments.filter((d) => d.status === 'active').length ?? 0} active`,
                  show: true,
                },
                {
                  label: 'Published Routines',
                  value: bundle?.semesters.filter((sem) => sem.routinePublished).length ?? 0,
                  hint: `${schedules.filter((x) => x.isPublished && x.verificationStatus === 'verified').length} published class entries`,
                  show: true,
                },
                {
                  label: 'Total Courses',
                  value: bundle?.courses.length ?? 0,
                  hint: `${bundle?.courses.filter((c) => c.verificationStatus === 'verified').length ?? 0} verified`,
                  show: true,
                },
                {
                  label: 'Verified Faculty',
                  value: faculty.filter((f) => f.verificationStatus === 'verified' && f.isActive).length,
                  hint: `${faculty.length} faculty records`,
                  show: true,
                },
                {
                  label: 'Registered Students',
                  value: users.filter((u) => u.role === 'student').length,
                  hint: `${users.length} user accounts`,
                  show: isAdmin,
                },
                {
                  label: 'Available Room Records',
                  value: confirmedRoomsCount,
                  hint: `of ${rooms.length} rooms confirmed bookable`,
                  show: true,
                },
                {
                  label: 'Pending Verification',
                  value: pendingVerificationCount,
                  hint: 'Conflicts, unmapped initials, flagged slots',
                  show: isAdmin,
                },
                {
                  label: 'Pending Room Requests',
                  value: pendingRequests.length,
                  hint: 'Awaiting manager or admin review',
                  show: true,
                },
              ] as Array<{ label: string; value: number; hint: string; show: boolean }>
            )
              .filter((stat) => stat.show)
              .map((stat) => (
                <Card key={stat.label}>
                  <CardHeader className="pb-2">
                    <CardDescription>{stat.label}</CardDescription>
                    <CardTitle className="text-3xl tabular-nums">{stat.value}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-slate-500">{stat.hint}</CardContent>
                </Card>
              ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Confirmed Bookable Rooms</CardDescription>
                <CardTitle className="text-2xl font-mono tabular-nums">
                  {confirmedRoomsCount} / {rooms.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                Rooms with verified capacity & availability
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Pending Room Requests</CardDescription>
                <CardTitle className="text-2xl font-mono tabular-nums">
                  {pendingRequests.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                Awaiting room manager or admin review
              </CardContent>
            </Card>

            {isAdmin && (
              <>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Verification Queue</CardDescription>
                    <CardTitle className="text-2xl font-mono tabular-nums">
                      {pendingVerificationCount}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-slate-500">
                    Conflicts, unmapped initials, flagged slots
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Open Routine Reports</CardDescription>
                    <CardTitle className="text-2xl font-mono tabular-nums">
                      {openReportsCount}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-slate-500">
                    Student-submitted discrepancy reports
                  </CardContent>
                </Card>
              </>
            )}
          </div>

          {isAdmin && conflictingCommencement.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/40">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2 text-amber-800">
                  <AlertTriangle className="h-5 w-5" />
                  <CardTitle className="text-base">
                    Action Required: Conflicting Spring 2027 Commencement Dates
                  </CardTitle>
                </div>
                <CardDescription>
                  ID Holder-41 (p. 3) lists 09 January 2027 while Program ID Code 42 (p. 9) lists 08 January 2027.
                  Both remain unpublished until an administrator selects the official date.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button size="sm" onClick={() => setTab('calendar')}>
                  Resolve Calendar Conflict
                </Button>
              </CardContent>
            </Card>
          )}

          {isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Administrative Audit Log</CardTitle>
                <CardDescription>Immutable action history recorded in Firestore</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingAdmin ? (
                  <Skeleton className="h-24 w-full" />
                ) : auditLogs.length === 0 ? (
                  <p className="text-sm text-slate-500">No audit entries recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {auditLogs.slice(0, 8).map((log) => (
                      <li key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <div>
                          <span className="font-mono text-xs font-semibold text-blue-700 mr-2">
                            {log.action}
                          </span>
                          <span className="text-slate-900">{log.summary}</span>
                        </div>
                        <span className="text-xs text-slate-500 font-mono">{log.actorEmail}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ROOMS & REQUESTS TAB */}
        <TabsContent value="rooms" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Room Booking Requests & Reservations
            </h2>
            <Button
              size="sm"
              onClick={() => {
                setBlockRoomId(rooms[0]?.id ?? '');
                setBlockModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Admin Room Block
            </Button>
          </div>

          <Card id="admin-room-requests" className="scroll-mt-28">
            <CardHeader>
              <CardTitle className="text-base">Student Booking Requests</CardTitle>
              <CardDescription>
                Approvals execute an atomic transaction against room_day_locks and verified room capacity.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {allRequests.length === 0 ? (
                <p className="text-sm text-slate-500">No room booking requests submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {allRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-lg border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">Room {req.roomNumber}</span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-xs tabular-nums">{req.date}</span>
                          <span className="font-mono text-xs tabular-nums">
                            {req.startTime}–{req.endTime}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span
                            className={`font-mono text-xs uppercase font-semibold ${
                              req.status === 'approved'
                                ? 'text-emerald-700'
                                : req.status === 'rejected'
                                  ? 'text-red-700'
                                  : req.status === 'pending'
                                    ? 'text-amber-700'
                                    : 'text-slate-500'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                        <p className="text-slate-700">{req.purpose}</p>
                        <p className="text-xs text-slate-500">
                          Requester: {req.requesterName} ({req.requesterEmail}) · Participants: {req.expectedParticipants}
                        </p>
                      </div>

                      {req.status === 'pending' && (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                          <Input
                            placeholder="Optional reviewer note"
                            value={reviewNotesById[req.id] ?? ''}
                            onChange={(e) =>
                              setReviewNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            className="sm:w-52 h-9 text-xs"
                          />
                          <Button
                            size="sm"
                            disabled={busyAction}
                            onClick={() => void handleReviewRequest(req.id, 'approved')}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyAction}
                            onClick={() => void handleReviewRequest(req.id, 'rejected')}
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Active Reservations */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Confirmed Reservations & Admin Blocks</CardTitle>
              <CardDescription>
                Authoritative reservations checked by Free Room Finder alongside class routines.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {reservations.filter((r) => r.status === 'approved').length === 0 ? (
                <p className="text-sm text-slate-500">No active reservations.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {reservations
                    .filter((r) => r.status === 'approved')
                    .map((res) => (
                      <div
                        key={res.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                      >
                        <div>
                          <div className="font-medium text-slate-900">
                            Room {res.roomNumber} · <span className="font-mono text-xs">{res.date}</span>{' '}
                            <span className="font-mono text-xs">{res.startTime}–{res.endTime}</span>
                          </div>
                          <div className="text-xs text-slate-600">
                            {res.publicLabel} ({res.reservationType})
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setCancelTargetId(res.id);
                            setCancelReason('');
                          }}
                        >
                          Cancel Reservation
                        </Button>
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Room Inventory & Capacity Confirmation */}
          <Card id="admin-room-management" className="scroll-mt-28">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Room Inventory & Capacity Verification</CardTitle>
                <CardDescription>
                  Rooms extracted from the routine start unconfirmed until physical capacity and availability are verified.
                </CardDescription>
              </div>
              <Input
                placeholder="Search room..."
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                className="sm:w-56"
              />
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4 font-medium">Room</th>
                      <th className="py-2 pr-4 font-medium">Type</th>
                      <th className="py-2 pr-4 font-medium">Capacity</th>
                      <th className="py-2 pr-4 font-medium">Confirmation Status</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rooms
                      .filter(
                        (r) =>
                          !roomSearch.trim() ||
                          r.roomNumber.toLowerCase().includes(roomSearch.toLowerCase()),
                      )
                      .map((room) => (
                        <tr key={room.id}>
                          <td className="py-2.5 pr-4 font-mono font-medium text-slate-900">
                            {room.roomNumber}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600">{room.roomType}</td>
                          <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-700">
                            {room.capacityVerified && room.verifiedCapacity
                              ? `${room.verifiedCapacity} seats`
                              : 'Unverified'}
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`text-xs font-mono ${
                                room.availabilityConfirmed && room.capacityVerified
                                  ? 'text-emerald-700 font-semibold'
                                  : 'text-amber-700'
                              }`}
                            >
                              {room.availabilityConfirmed && room.capacityVerified
                                ? 'Confirmed'
                                : 'Availability not confirmed'}
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingRoom(room);
                                setRoomCapDraft(room.verifiedCapacity ? String(room.verifiedCapacity) : '');
                                setRoomCapVerifiedDraft(room.capacityVerified);
                                setRoomAvailConfirmedDraft(room.availabilityConfirmed);
                                setRoomActiveDraft(room.isActive);
                                setRoomNotesDraft(room.notes ?? '');
                              }}
                            >
                              <DoorOpen className="h-3.5 w-3.5" />
                              Configure
                            </Button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* CALENDAR & CONFLICTS TAB */}
        {isAdmin && (
          <TabsContent value="calendar" className="space-y-6">
            {conflictingCommencement.length >= 2 && (
              <Card className="border-amber-200 bg-amber-50/50">
                <CardHeader>
                  <CardTitle className="text-base">
                    Resolve Commencement Date Conflict (Spring 2027)
                  </CardTitle>
                  <CardDescription>
                    Both source booklets specify different commencement dates. Choose the verified date to publish to students.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="conflict-note">Resolution Note (logged to audit trail)</Label>
                    <Input
                      id="conflict-note"
                      value={conflictResolutionNote}
                      onChange={(e) => setConflictResolutionNote(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {conflictingCommencement.map((ev) => {
                      const other = conflictingCommencement.find((x) => x.id !== ev.id);
                      return (
                        <div key={ev.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                          <div className="font-mono text-xs text-slate-500">
                            {ev.sourceContext} · Page {ev.sourcePage}
                          </div>
                          <div className="font-semibold text-slate-900">{ev.dateDisplay}</div>
                          <p className="text-xs text-slate-600">{ev.title}</p>
                          {other && (
                            <Button
                              size="sm"
                              disabled={busyAction}
                              onClick={() => void handleResolveConflict(ev.id, other.id)}
                            >
                              Approve & Publish {ev.dateDisplay}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-base">Academic Calendar Events</CardTitle>
                  <CardDescription>
                    Manage registration, exam, deadline, and holiday entries.
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => openEventModal()}>
                  <Plus className="h-4 w-4" />
                  Add Event
                </Button>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <div className="font-medium text-slate-900">{ev.title}</div>
                        <div className="text-xs text-slate-500">
                          <span className="font-mono">{ev.dateDisplay}</span> · {EVENT_CATEGORY_LABELS[ev.category]} ·{' '}
                          <span className="font-mono">
                            {ev.isPublished ? 'Published' : `Unpublished (${ev.verificationStatus})`}
                          </span>
                        </div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => openEventModal(ev)}>
                        <Calendar className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ROUTINE & REPORTS TAB */}
        {isAdmin && (
          <TabsContent value="routine" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">Routine Publication & Class Schedules</CardTitle>
                  <CardDescription>
                    Add, update, or remove slots. Automatic conflict validation checks room, section, and faculty overlap.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {currentSemester && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyAction || !firebaseUser?.email}
                      onClick={async () => {
                        if (!firebaseUser?.email) return;
                        setBusyAction(true);
                        try {
                          await toggleSemesterRoutinePublish({
                            semesterId: currentSemester.id,
                            routinePublished: !currentSemester.routinePublished,
                            actorUid: firebaseUser.uid,
                            actorEmail: firebaseUser.email,
                          });
                          await refreshBundle();
                          setFeedback({
                            type: 'ok',
                            text: `Routine ${!currentSemester.routinePublished ? 'published' : 'unpublished'}.`,
                          });
                        } catch (err) {
                          setFeedback({
                            type: 'err',
                            text: err instanceof Error ? err.message : 'Unable to update publish flag.',
                          });
                        } finally {
                          setBusyAction(false);
                        }
                      }}
                    >
                      {currentSemester.routinePublished ? 'Unpublish Routine' : 'Publish Routine'}
                    </Button>
                  )}
                  <Button size="sm" onClick={() => openScheduleModal()}>
                    <Plus className="h-4 w-4" />
                    Add Class Slot
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <NativeSelect
                    value={routineSectionFilter}
                    onChange={(e) => setRoutineSectionFilter(e.target.value)}
                    className="sm:w-44"
                  >
                    <option value="ALL">All Sections</option>
                    {sectionOptions.map((s) => (
                      <option key={s} value={s}>
                        Section {s}
                      </option>
                    ))}
                  </NativeSelect>
                  <Input
                    placeholder="Filter by course code, faculty, or room..."
                    value={routineSearch}
                    onChange={(e) => setRoutineSearch(e.target.value)}
                  />
                </div>

                <div className="overflow-x-auto max-h-[420px] overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <tr>
                        <th className="p-2.5">Day / Slot</th>
                        <th className="p-2.5">Course</th>
                        <th className="p-2.5">Sec</th>
                        <th className="p-2.5">Room</th>
                        <th className="p-2.5">Faculty</th>
                        <th className="p-2.5">Status</th>
                        <th className="p-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {schedules
                        .filter((s) => routineSectionFilter === 'ALL' || s.sectionLabel === routineSectionFilter)
                        .filter((s) => {
                          const q = routineSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            s.courseCode.toLowerCase().includes(q) ||
                            (s.facultyInitials ?? '').toLowerCase().includes(q) ||
                            s.roomNumber.toLowerCase().includes(q)
                          );
                        })
                        .slice(0, 120)
                        .map((s) => (
                          <tr key={s.id}>
                            <td className="p-2.5 font-mono">
                              {s.dayOfWeek.slice(0, 3)} S{s.slotIndex} ({s.startTime})
                            </td>
                            <td className="p-2.5 font-semibold text-slate-900">{s.courseCode}</td>
                            <td className="p-2.5 font-mono">{s.sectionLabel}</td>
                            <td className="p-2.5 font-mono">{s.roomNumber}</td>
                            <td className="p-2.5 font-mono">{s.facultyInitials ?? '—'}</td>
                            <td className="p-2.5 font-mono">{s.verificationStatus}</td>
                            <td className="p-2.5 text-right space-x-1 whitespace-nowrap">
                              <Button size="sm" variant="ghost" onClick={() => openScheduleModal(s)}>
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Delete ${s.courseCode} slot`}
                                onClick={() => setDeleteScheduleTarget(s)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-700" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Student Routine Reports */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Reported Routine Discrepancies</CardTitle>
                <CardDescription>Issues submitted by students from the Class Routine page</CardDescription>
              </CardHeader>
              <CardContent>
                {routineReports.length === 0 ? (
                  <p className="text-sm text-slate-500">No routine discrepancy reports submitted.</p>
                ) : (
                  <div className="space-y-3">
                    {routineReports.map((rep) => (
                      <div key={rep.id} className="rounded-lg border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                        <div className="space-y-1">
                          <div className="font-medium text-slate-900">
                            {rep.sectionLabel ? `Section ${rep.sectionLabel}` : 'General'}{' '}
                            {rep.courseCode ? `· ${rep.courseCode}` : ''} ·{' '}
                            <span className="font-mono text-xs uppercase">{rep.status}</span>
                          </div>
                          <p className="text-slate-700">{rep.issueDescription}</p>
                          <p className="text-xs text-slate-500">Reported by {rep.reporterEmail ?? rep.reporterUid}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {(['reviewed', 'resolved', 'dismissed'] as const).map((st) => (
                            <Button
                              key={st}
                              size="sm"
                              variant={rep.status === st ? 'default' : 'outline'}
                              disabled={busyAction || !firebaseUser?.email}
                              onClick={async () => {
                                if (!firebaseUser?.email) return;
                                setBusyAction(true);
                                try {
                                  await updateRoutineReportStatus({
                                    reportId: rep.id,
                                    status: st,
                                    actorUid: firebaseUser.uid,
                                    actorEmail: firebaseUser.email,
                                  });
                                  await loadAdminData();
                                } finally {
                                  setBusyAction(false);
                                }
                              }}
                            >
                              {st}
                            </Button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* FACULTY TAB */}
        {isAdmin && (
          <TabsContent value="faculty" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">Faculty Management & Contact Authorization</CardTitle>
                  <CardDescription>
                    Personal phone and email records from registration advisor lists remain hidden in faculty_private unless explicitly authorized.
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => openFacultyModal()}>
                  <Plus className="h-4 w-4" />
                  Add Faculty
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="Search faculty by name or initials..."
                  value={facultySearch}
                  onChange={(e) => setFacultySearch(e.target.value)}
                />
                <div className="overflow-x-auto max-h-[460px] overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <tr>
                        <th className="p-2.5">Initials</th>
                        <th className="p-2.5">Full Name</th>
                        <th className="p-2.5">Context</th>
                        <th className="p-2.5">Private Advisor Contact (Admin Only)</th>
                        <th className="p-2.5">Public Contact</th>
                        <th className="p-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {faculty
                        .filter((f) => {
                          const q = facultySearch.trim().toLowerCase();
                          if (!q) return true;
                          return f.fullName.toLowerCase().includes(q) || f.initials.toLowerCase().includes(q);
                        })
                        .map((fac) => {
                          const priv = privateByFacultyId.get(fac.id);
                          return (
                            <tr key={fac.id}>
                              <td className="p-2.5 font-mono font-semibold text-blue-700">{fac.initials}</td>
                              <td className="p-2.5 font-medium text-slate-900">
                                {fac.fullName}
                                {!fac.isActive && <span className="ml-2 text-red-700 font-mono">(Inactive)</span>}
                              </td>
                              <td className="p-2.5 font-mono text-slate-600">{fac.advisorContext}</td>
                              <td className="p-2.5 text-slate-600 font-mono">
                                {priv ? `${priv.personalPhone ?? '—'} · ${priv.personalEmail ?? '—'}` : '—'}
                              </td>
                              <td className="p-2.5 font-mono">
                                {fac.publicContactVisible ? 'Authorized' : 'Hidden'}
                              </td>
                              <td className="p-2.5 text-right">
                                <Button size="sm" variant="outline" onClick={() => openFacultyModal(fac)}>
                                  <Users className="h-3.5 w-3.5" />
                                  Edit
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* DATA VERIFICATION TAB */}
        {isAdmin && (
          <TabsContent value="verification" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">Source Document Verification Queue</CardTitle>
                  <CardDescription>
                    Inspect conflicts, missing routine sections/faculty, and unmapped acronyms before publishing.
                  </CardDescription>
                </div>
                <NativeSelect
                  value={verificationFilter}
                  onChange={(e) => setVerificationFilter(e.target.value)}
                  className="sm:w-56"
                >
                  <option value="pending_all">Needs Review ({pendingVerificationCount})</option>
                  <option value="all">All Imported Records ({importedRecords.length})</option>
                  <option value="verified">Verified</option>
                  <option value="rejected">Rejected</option>
                </NativeSelect>
              </CardHeader>
              <CardContent className="space-y-3">
                {importedRecords
                  .filter((rec) => {
                    if (verificationFilter === 'all') return true;
                    if (verificationFilter === 'pending_all') {
                      return rec.verificationStatus !== 'verified' && rec.verificationStatus !== 'rejected';
                    }
                    return rec.verificationStatus === verificationFilter;
                  })
                  .map((rec) => (
                    <div key={rec.id} className="rounded-lg border border-slate-200 p-4 space-y-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-medium text-slate-900">
                          {rec.recordType} · <span className="font-mono text-xs">{rec.context}</span> ·{' '}
                          <span className="text-xs text-slate-500">
                            {rec.sourceDocument} (p. {rec.sourcePage ?? '—'})
                          </span>
                        </div>
                        <span className="font-mono text-xs uppercase font-semibold text-amber-700">
                          {rec.verificationStatus}
                        </span>
                      </div>

                      {rec.conflictDetails && (
                        <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-2.5">
                          {rec.conflictDetails}
                        </p>
                      )}

                      <div className="text-xs font-mono text-slate-600 bg-slate-50 rounded-md p-2 overflow-x-auto">
                        Original: {JSON.stringify(rec.originalValue)}
                      </div>

                      {rec.verificationStatus !== 'verified' && rec.verificationStatus !== 'rejected' && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Button
                            size="sm"
                            disabled={busyAction || !firebaseUser?.email}
                            onClick={async () => {
                              if (!firebaseUser?.email) return;
                              setBusyAction(true);
                              try {
                                await updateImportedRecordStatus({
                                  record: rec,
                                  status: 'verified',
                                  actorUid: firebaseUser.uid,
                                  actorEmail: firebaseUser.email,
                                });
                                await Promise.all([refreshBundle(), loadAdminData()]);
                              } finally {
                                setBusyAction(false);
                              }
                            }}
                          >
                            <FileCheck className="h-3.5 w-3.5" />
                            Approve & Verify
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyAction || !firebaseUser?.email}
                            onClick={async () => {
                              if (!firebaseUser?.email) return;
                              setBusyAction(true);
                              try {
                                await updateImportedRecordStatus({
                                  record: rec,
                                  status: 'rejected',
                                  actorUid: firebaseUser.uid,
                                  actorEmail: firebaseUser.email,
                                });
                                await Promise.all([refreshBundle(), loadAdminData()]);
                              } finally {
                                setBusyAction(false);
                              }
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* USERS & AUDIT LOGS TAB */}
        {isAdmin && (
          <TabsContent value="users" className="space-y-6">
            <Card id="admin-user-management" className="scroll-mt-28">
              <CardHeader>
                <CardTitle className="text-base">User Roles & Access Control</CardTitle>
                <CardDescription>
                  Assign student, room_manager, or admin permissions. Role documents sync automatically.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {users.length === 0 ? (
                  <p className="text-sm text-slate-500">No user accounts loaded.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <div key={u.uid} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                        <div>
                          <div className="font-medium text-slate-900">{u.displayName}</div>
                          <div className="text-xs text-slate-500 font-mono">{u.email}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-slate-400" />
                          <NativeSelect
                            value={u.role}
                            disabled={busyAction || u.uid === firebaseUser.uid}
                            onChange={async (e) => {
                              if (!firebaseUser?.email) return;
                              const nextRole = e.target.value as UserRole;
                              setBusyAction(true);
                              try {
                                await setUserRoleByAdmin({
                                  targetUser: u,
                                  newRole: nextRole,
                                  actorUid: firebaseUser.uid,
                                  actorEmail: firebaseUser.email,
                                });
                                await loadAdminData();
                                setFeedback({ type: 'ok', text: `Updated ${u.email} to ${nextRole}.` });
                              } catch (err) {
                                setFeedback({
                                  type: 'err',
                                  text: err instanceof Error ? err.message : 'Unable to update role.',
                                });
                              } finally {
                                setBusyAction(false);
                              }
                            }}
                            className="w-40 h-9 text-xs"
                          >
                            <option value="student">student</option>
                            <option value="room_manager">room_manager</option>
                            <option value="admin">admin</option>
                          </NativeSelect>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card id="admin-audit-logs" className="scroll-mt-28">
              <CardHeader>
                <CardTitle className="text-base">Audit Logs</CardTitle>
                <CardDescription>
                  Immutable administrative action history recorded in Firestore. Entries cannot be
                  edited or deleted.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loadingAdmin ? (
                  <Skeleton className="h-24 w-full" />
                ) : auditLogs.length === 0 ? (
                  <p className="text-sm text-slate-500">No audit entries recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {auditLogs.map((log) => (
                      <li
                        key={log.id}
                        className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <Badge variant="default" className="mr-2">
                            {log.action}
                          </Badge>
                          <span className="text-slate-900">{log.summary}</span>
                          {log.reason && (
                            <span className="block text-xs text-slate-500">Reason: {log.reason}</span>
                          )}
                        </div>
                        <span className="shrink-0 text-xs text-slate-500">
                          {log.actorEmail} · {log.actorRole}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* CATALOG: DEPARTMENTS / SEMESTERS / SECTIONS / COURSES */}
        {isAdmin && (
          <TabsContent value="catalog" className="space-y-6">
            <Card id="admin-departments" className="scroll-mt-28">
              <CardHeader>
                <CardTitle className="text-base">Departments ({bundle?.departments.length ?? 0})</CardTitle>
                <CardDescription>
                  Departments are managed through source-document sync. Upcoming departments stay
                  inactive until their verified records are published.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-slate-100">
                  {(bundle?.departments ?? []).map((dept) => (
                    <li key={dept.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {dept.code} — {dept.name}
                        </p>
                        {dept.description && (
                          <p className="mt-0.5 max-w-xl text-xs text-slate-500">{dept.description}</p>
                        )}
                      </div>
                      <Badge variant={dept.status === 'active' ? 'success' : 'warning'}>
                        {dept.status === 'active' ? 'Active' : 'Upcoming'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card id="admin-semesters" className="scroll-mt-28">
              <CardHeader>
                <CardTitle className="text-base">Semesters / Academic Terms</CardTitle>
                <CardDescription>
                  Routine publish state is controlled from Class Routines.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-slate-100">
                  {(bundle?.semesters ?? []).map((sem) => (
                    <li key={sem.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {sem.name} <span className="font-normal text-slate-500">({sem.code})</span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Department: {sem.departmentId}
                          {sem.lastUpdatedDisplay ? ` · Last updated ${sem.lastUpdatedDisplay}` : ''}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        {sem.isCurrent && <Badge variant="default">Current</Badge>}
                        <Badge variant={sem.isPublished ? 'success' : 'secondary'}>
                          {sem.isPublished ? 'Published' : 'Unpublished'}
                        </Badge>
                        <Badge variant={sem.routinePublished ? 'success' : 'warning'}>
                          Routine {sem.routinePublished ? 'Published' : 'Unpublished'}
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card id="admin-sections" className="scroll-mt-28">
              <CardHeader>
                <CardTitle className="text-base">
                  Sections ({bundle?.sections.filter((x) => x.isPublished).length ?? 0} published)
                </CardTitle>
                <CardDescription>
                  Section labels encode study semester and letter (for example 6B, 10H).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {sortSectionLabels(
                    (bundle?.sections ?? []).filter((x) => x.isPublished).map((x) => x.label),
                  ).map((label) => (
                    <Badge key={label} variant="secondary">
                      Section {label}
                    </Badge>
                  ))}
                  {(bundle?.sections ?? []).length === 0 && (
                    <p className="text-sm text-slate-500">No sections loaded.</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card id="admin-courses" className="scroll-mt-28">
              <CardHeader>
                <CardTitle className="text-base">Courses ({bundle?.courses.length ?? 0})</CardTitle>
                <CardDescription>
                  Verified courses power the personalized routine builder. Unverified courses stay
                  hidden from students.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-4 font-medium">Code</th>
                        <th className="py-2 pr-4 font-medium">Title</th>
                        <th className="py-2 pr-4 font-medium">Semester</th>
                        <th className="py-2 pr-4 font-medium">Credits</th>
                        <th className="py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(bundle?.courses ?? []).slice(0, 200).map((course) => (
                        <tr key={course.id}>
                          <td className="whitespace-nowrap py-2 pr-4 font-mono font-semibold text-slate-900">
                            {course.displayCode}
                            {course.isLab ? ' · Lab' : ''}
                          </td>
                          <td className="py-2 pr-4 text-slate-600">{course.title ?? 'Coming Soon'}</td>
                          <td className="py-2 pr-4 text-slate-600">
                            {course.packageSemesterLabel ?? '—'}
                          </td>
                          <td className="py-2 pr-4 tabular-nums text-slate-600">
                            {course.credits ?? '—'}
                          </td>
                          <td className="py-2">
                            <Badge
                              variant={course.verificationStatus === 'verified' ? 'success' : 'warning'}
                            >
                              {course.verificationStatus}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* SETTINGS */}
        {isAdmin && (
          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Source Documents & Sync</CardTitle>
                <CardDescription>
                  Verified source records are synced into Firestore from the registration package and
                  class routine documents. Syncing never publishes unverified or conflicting records.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge variant={bundle?.isFirestoreSeeded ? 'success' : 'warning'}>
                    {bundle?.isFirestoreSeeded ? 'Firestore synced' : 'Initial sync pending'}
                  </Badge>
                  <Button
                    size="sm"
                    variant={bundle?.isFirestoreSeeded ? 'outline' : 'default'}
                    onClick={() => void handleSyncSourceDocs()}
                    disabled={syncingSeed}
                  >
                    <Database className="h-4 w-4" aria-hidden="true" />
                    {syncingSeed
                      ? 'Syncing…'
                      : bundle?.isFirestoreSeeded
                        ? 'Re-Sync Source Documents'
                        : 'Sync Source Documents to Firestore'}
                  </Button>
                </div>
                {(bundle?.dataSources ?? []).length > 0 && (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {(bundle?.dataSources ?? []).map((src) => (
                      <li key={src.id} className="py-2.5">
                        <span className="font-medium text-slate-900">{src.title}</span>{' '}
                        <span className="text-xs text-slate-500">
                          {src.fileName} · {src.pageCount} pages
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Access & Security</CardTitle>
                <CardDescription>
                  Permissions are enforced by Firestore security rules, not only by this interface.
                  Students can never assign themselves admin or room-manager roles.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-600">
                <p>
                  Your role: <Badge variant="default" className="uppercase">{userProfile?.role}</Badge>
                </p>
                <p>
                  Manage roles from User Management. Every administrative action is written to the
                  immutable audit log.
                </p>
                <Button size="sm" variant="outline" onClick={() => setTab('users')}>
                  Open User Management
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        )}
        </div>
      </Tabs>

      {/* Edit Room Modal */}
      <Dialog open={Boolean(editingRoom)} onOpenChange={(o) => !o && setEditingRoom(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure Room {editingRoom?.roomNumber}</DialogTitle>
            <DialogDescription>
              Verify physical seating capacity before enabling student room bookings.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveRoom} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="room-cap">Verified Capacity (Seats)</Label>
              <Input
                id="room-cap"
                type="number"
                min={1}
                placeholder="e.g. 45"
                value={roomCapDraft}
                onChange={(e) => setRoomCapDraft(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={roomCapVerifiedDraft}
                onChange={(e) => setRoomCapVerifiedDraft(e.target.checked)}
              />
              Capacity physically verified
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={roomAvailConfirmedDraft}
                onChange={(e) => setRoomAvailConfirmedDraft(e.target.checked)}
              />
              Availability confirmed for Free Room Finder bookings
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={roomActiveDraft}
                onChange={(e) => setRoomActiveDraft(e.target.checked)}
              />
              Room active
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="room-notes">Notes (Optional)</Label>
              <Input
                id="room-notes"
                value={roomNotesDraft}
                onChange={(e) => setRoomNotesDraft(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingRoom(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busyAction}>
                Save Room
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Admin Room Block Modal */}
      <Dialog open={blockModalOpen} onOpenChange={setBlockModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Administrative Room Reservation</DialogTitle>
            <DialogDescription>
              Reserve a room for exams, makeup classes, department meetings, or maintenance.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAdminBlock} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="block-room">Room</Label>
              <NativeSelect
                id="block-room"
                value={blockRoomId}
                onChange={(e) => setBlockRoomId(e.target.value)}
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.roomNumber} ({r.roomType})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="block-date">Date</Label>
                <Input id="block-date" type="date" value={blockDate} onChange={(e) => setBlockDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="block-start">Start</Label>
                <Input id="block-start" type="time" value={blockStart} onChange={(e) => setBlockStart(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="block-end">End</Label>
                <Input id="block-end" type="time" value={blockEnd} onChange={(e) => setBlockEnd(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="block-type">Reservation Type</Label>
              <NativeSelect
                id="block-type"
                value={blockType}
                onChange={(e) => setBlockType(e.target.value as ReservationType)}
              >
                <option value="exam">Examination</option>
                <option value="special_class">Special / Makeup Class</option>
                <option value="meeting">Faculty / Department Meeting</option>
                <option value="admin_block">Administrative Block</option>
                <option value="maintenance">Maintenance</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="block-label">Public Label</Label>
              <Input
                id="block-label"
                placeholder="e.g. CSE Final Viva / Maintenance"
                value={blockLabel}
                onChange={(e) => setBlockLabel(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setBlockModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busyAction}>
                Confirm Block
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Reservation Modal */}
      <Dialog open={Boolean(cancelTargetId)} onOpenChange={(o) => !o && setCancelTargetId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Room Reservation</DialogTitle>
            <DialogDescription>
              Provide a mandatory reason for releasing this room slot.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCancelReservation} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cancel-reason">Cancellation Reason</Label>
              <Textarea
                id="cancel-reason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCancelTargetId(null)}>
                Keep Reservation
              </Button>
              <Button type="submit" variant="destructive" disabled={busyAction}>
                Cancel Reservation
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Schedule Editor Modal */}
      <Dialog open={scheduleModalOpen} onOpenChange={setScheduleModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingScheduleId ? 'Edit Class Slot' : 'Add Class Slot'}</DialogTitle>
            <DialogDescription>
              Checks room, section, and faculty conflicts before saving.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSchedule} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="sched-course">Course Code</Label>
                <Input id="sched-course" value={schedCourseCode} onChange={(e) => setSchedCourseCode(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sched-section">Section</Label>
                <Input id="sched-section" value={schedSection} onChange={(e) => setSchedSection(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="sched-title">Course Title (Optional)</Label>
              <Input id="sched-title" value={schedCourseTitle} onChange={(e) => setSchedCourseTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="sched-fac">Faculty Initials</Label>
                <Input id="sched-fac" value={schedFacultyInitials} onChange={(e) => setSchedFacultyInitials(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sched-room">Room</Label>
                <NativeSelect id="sched-room" value={schedRoomId} onChange={(e) => setSchedRoomId(e.target.value)}>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="sched-day">Day</Label>
                <NativeSelect id="sched-day" value={schedDay} onChange={(e) => setSchedDay(e.target.value as DayOfWeek)}>
                  {ROUTINE_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="sched-slot">Time Slot</Label>
                <NativeSelect id="sched-slot" value={schedSlotIdx} onChange={(e) => setSchedSlotIdx(Number(e.target.value))}>
                  {ROUTINE_SLOTS.map((s) => (
                    <option key={s.slotIndex} value={s.slotIndex}>
                      Slot {s.slotIndex} ({s.timeLabel})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="flex items-center gap-4 pt-1 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={schedIsLab} onChange={(e) => setSchedIsLab(e.target.checked)} />
                Laboratory session
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={schedPublished} onChange={(e) => setSchedPublished(e.target.checked)} />
                Published
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setScheduleModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busyAction}>
                Save Slot
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Event Editor Modal */}
      <Dialog open={eventModalOpen} onOpenChange={setEventModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingEventId ? 'Edit Academic Event' : 'Add Academic Event'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEvent} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="ev-title">Event Title</Label>
              <Input id="ev-title" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ev-cat">Category</Label>
                <NativeSelect id="ev-cat" value={evCategory} onChange={(e) => setEvCategory(e.target.value as EventCategory)}>
                  {Object.entries(EVENT_CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ev-disp">Display Date Text</Label>
                <Input id="ev-disp" value={evDateDisplay} onChange={(e) => setEvDateDisplay(e.target.value)} required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ev-start">Start Date</Label>
                <Input id="ev-start" type="date" value={evStartDate} onChange={(e) => setEvStartDate(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ev-end">End Date</Label>
                <Input id="ev-end" type="date" value={evEndDate} onChange={(e) => setEvEndDate(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-desc">Description (Optional)</Label>
              <Textarea id="ev-desc" value={evDescription} onChange={(e) => setEvDescription(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={evPublished} onChange={(e) => setEvPublished(e.target.checked)} />
              Published to students
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEventModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busyAction}>
                Save Event
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete schedule confirmation */}
      <Dialog
        open={Boolean(deleteScheduleTarget)}
        onOpenChange={(open) => !open && setDeleteScheduleTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Class Slot?</DialogTitle>
            <DialogDescription>
              {deleteScheduleTarget
                ? `${deleteScheduleTarget.courseCode} · Section ${deleteScheduleTarget.sectionLabel} · ${deleteScheduleTarget.dayOfWeek} ${deleteScheduleTarget.timeLabel} · Room ${deleteScheduleTarget.roomNumber} will be permanently removed from the routine.`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteScheduleTarget(null)}>
              Keep Slot
            </Button>
            <Button
              variant="destructive"
              disabled={busyAction}
              onClick={async () => {
                if (!firebaseUser?.email || !deleteScheduleTarget) return;
                const target = deleteScheduleTarget;
                setBusyAction(true);
                try {
                  await deleteClassSchedule({
                    scheduleId: target.id,
                    summary: `Deleted ${target.courseCode} (${target.sectionLabel}) on ${target.dayOfWeek} Room ${target.roomNumber}.`,
                    actorUid: firebaseUser.uid,
                    actorEmail: firebaseUser.email,
                  });
                  setDeleteScheduleTarget(null);
                  await Promise.all([refreshBundle(), loadAdminData()]);
                  setFeedback({ type: 'ok', text: `Deleted ${target.courseCode} class slot.` });
                } catch (err) {
                  setFeedback({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Unable to delete class slot.',
                  });
                } finally {
                  setBusyAction(false);
                }
              }}
            >
              {busyAction ? 'Deleting…' : 'Delete Slot'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Faculty Editor Modal */}
      <Dialog open={facultyModalOpen} onOpenChange={setFacultyModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingFacultyId ? 'Edit Faculty Profile' : 'Add Faculty Member'}</DialogTitle>
            <DialogDescription>
              Only explicitly authorized contact fields are published to the public directory.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveFaculty} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <Label htmlFor="fac-name">Full Name</Label>
                <Input id="fac-name" value={facFullName} onChange={(e) => setFacFullName(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fac-init">Initials</Label>
                <Input id="fac-init" value={facInitials} onChange={(e) => setFacInitials(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="fac-desig">Designation (only if verified)</Label>
              <Input id="fac-desig" value={facDesignation} onChange={(e) => setFacDesignation(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="fac-email">Official Email</Label>
                <Input id="fac-email" type="email" value={facEmail} onChange={(e) => setFacEmail(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fac-phone">Authorized Public Phone</Label>
                <Input id="fac-phone" value={facPublicPhone} onChange={(e) => setFacPublicPhone(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="fac-desk">Desk Number (Optional)</Label>
                <Input
                  id="fac-desk"
                  placeholder="Leave empty if unknown"
                  value={facDeskNumber}
                  onChange={(e) => setFacDeskNumber(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fac-photo">Photo URL (Optional)</Label>
                <Input
                  id="fac-photo"
                  type="url"
                  placeholder="https://…"
                  value={facPhotoUrl}
                  onChange={(e) => setFacPhotoUrl(e.target.value)}
                />
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Desk number and photo are public directory fields. Leave them empty when unverified —
              students will see &ldquo;Coming Soon&rdquo;.
            </p>
            <div className="space-y-1">
              <Label htmlFor="fac-status">Verification Status</Label>
              <NativeSelect
                id="fac-status"
                value={facStatus}
                onChange={(e) => setFacStatus(e.target.value as 'pending' | 'verified' | 'flagged')}
              >
                <option value="verified">verified</option>
                <option value="pending">pending</option>
                <option value="flagged">flagged</option>
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2 text-sm pt-1">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={facPublicVisible}
                  onChange={(e) => setFacPublicVisible(e.target.checked)}
                />
                Authorize public display of official email & public phone
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={facActive} onChange={(e) => setFacActive(e.target.checked)} />
                Active faculty profile
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setFacultyModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busyAction}>
                Save Faculty
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
