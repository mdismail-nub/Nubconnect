import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  ImageDown,
  Info,
  Save,
  Search,
  CalendarRange,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RoutineExportDialog, type ExportFormat } from '../components/RoutineExportDialog';
import {
  BreakRow,
  DAY_LABELS,
  TimelineClassCard,
  TimetableLegend,
  WeekStrip,
  WeeklyTimetable,
  classTimings,
  todayRoutineDay,
} from '../components/Timetable';
import { ROUTINE_DAYS } from '../lib/routine';
import { timeToMinutes } from '../lib/validation';
import type { DayOfWeek } from '../types/academic';
import {
  buildPersonalRoutine,
  groupCoursesBySemester,
  normalizeCourseCode,
  sectionsForCourse,
} from '../lib/personalRoutine';
import { savePersonalRoutineProfile } from '../services/firestoreService';
import type { Course, SelectedCourse } from '../types/academic';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
  Skeleton,
} from '../components/ui/primitives';

function selectionKey(course: Course): string {
  return `${normalizeCourseCode(course.code)}|${course.packageSemesterLabel ?? ''}`;
}

export function PersonalRoutinePage() {
  const {
    bundle,
    loadingBundle,
    bundleError,
    refreshBundle,
    firebaseUser,
    userProfile,
    authReady,
    signIn,
    updateLocalProfile,
    setActivePage,
  } = useApp();

  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [profileTouched, setProfileTouched] = useState(false);
  const [selections, setSelections] = useState<SelectedCourse[] | null>(null);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [timelineDay, setTimelineDay] = useState<DayOfWeek>(() => todayRoutineDay() ?? 'SATURDAY');

  const departments = (bundle?.departments ?? []).filter((d) => d.status === 'active');
  const effectiveName = profileTouched ? fullName : (userProfile?.displayName ?? '');
  const effectiveStudentId = profileTouched ? studentId : (userProfile?.studentId ?? '');
  const effectiveDepartmentId =
    departmentId || userProfile?.departmentId || departments[0]?.id || 'cse';
  const effectiveSelections = selections ?? userProfile?.selectedCourses ?? [];

  const deptCourses = useMemo(() => {
    const seen = new Set<string>();
    return (bundle?.courses ?? []).filter((course) => {
      if (course.departmentId !== effectiveDepartmentId) return false;
      if (course.verificationStatus !== 'verified') return false;
      const key = selectionKey(course);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [bundle, effectiveDepartmentId]);

  const grouped = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = query
      ? deptCourses.filter(
          (c) =>
            c.displayCode.toLowerCase().includes(query) ||
            (c.title ?? '').toLowerCase().includes(query),
        )
      : deptCourses;
    return groupCoursesBySemester(filtered);
  }, [deptCourses, search]);

  const schedules = bundle?.schedules ?? [];
  const routine = useMemo(
    () => buildPersonalRoutine(schedules, effectiveSelections),
    [schedules, effectiveSelections],
  );
  const routineSchedules = routine.entries.map((e) => e.schedule);
  const totalCredits = effectiveSelections.reduce((sum, sel) => {
    const course = deptCourses.find((c) => c.id === sel.courseId);
    return sum + (course?.credits ?? 0);
  }, 0);

  const isSelected = (course: Course) =>
    effectiveSelections.some(
      (s) =>
        normalizeCourseCode(s.courseCode) === normalizeCourseCode(course.code) &&
        (s.semesterLabel ?? '') === (course.packageSemesterLabel ?? ''),
    );

  const toggleCourse = (course: Course) => {
    setFeedback(null);
    if (isSelected(course)) {
      setSelections(
        effectiveSelections.filter(
          (s) =>
            !(
              normalizeCourseCode(s.courseCode) === normalizeCourseCode(course.code) &&
              (s.semesterLabel ?? '') === (course.packageSemesterLabel ?? '')
            ),
        ),
      );
      return;
    }
    const options = sectionsForCourse(schedules, course.code);
    setSelections([
      ...effectiveSelections,
      {
        courseId: course.id,
        courseCode: course.code,
        displayCode: course.displayCode,
        title: course.title,
        semesterLabel: course.packageSemesterLabel,
        sectionLabel: options[0]?.sectionLabel ?? '',
        isLab: course.isLab,
      },
    ]);
  };

  const changeSection = (selection: SelectedCourse, sectionLabel: string) => {
    setFeedback(null);
    setSelections(
      effectiveSelections.map((s) =>
        s.courseId === selection.courseId && s.semesterLabel === selection.semesterLabel
          ? { ...s, sectionLabel }
          : s,
      ),
    );
  };

  const handleSave = async () => {
    if (!firebaseUser) return;
    if (!effectiveName.trim()) {
      setFeedback({ type: 'err', text: 'Please enter your full name.' });
      return;
    }
    const incomplete = effectiveSelections.filter((s) => !s.sectionLabel);
    if (incomplete.length > 0) {
      setFeedback({
        type: 'err',
        text: `Choose a section for ${incomplete.map((s) => s.displayCode).join(', ')} — or remove the course if its schedule is not published yet.`,
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await savePersonalRoutineProfile(firebaseUser.uid, {
        displayName: effectiveName,
        studentId: effectiveStudentId,
        departmentId: effectiveDepartmentId,
        selectedCourses: effectiveSelections,
      });
      updateLocalProfile({
        displayName: effectiveName.trim(),
        studentId: effectiveStudentId.trim(),
        departmentId: effectiveDepartmentId,
        profileCompleted: true,
        selectedCourses: effectiveSelections,
      });
      setFeedback({
        type: 'ok',
        text: 'Your personalized routine is saved. It will be here when you sign in again.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save your routine. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!authReady || loadingBundle) {
    return (
      <div className="space-y-6" aria-label="Loading personalized routine">
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-96 w-full rounded-lg" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CalendarRange className="h-6 w-6 text-blue-700" aria-hidden="true" />
          <CardTitle className="pt-2">Your Personalized Routine</CardTitle>
          <CardDescription>
            Northern University Bangladesh follows an open-credit system, so your timetable may
            mix courses from several semesters. Sign in with Google, pick the courses you actually
            take, and NUB Connect builds one weekly routine — with conflict warnings if two classes
            overlap.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button size="lg" onClick={() => void signIn()}>Sign In with Google</Button>
          <Button variant="outline" onClick={() => setActivePage('routine')}>
            View Section Routine Instead
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (bundleError) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Unable to load courses</CardTitle>
          <CardDescription>{bundleError}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void refreshBundle()}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  const needsProfile = !userProfile?.profileCompleted;

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <p className="section-label">Your Timetable</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          My Personalized Routine
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Select courses from any semester, choose the section you attend for each, and your weekly
          timetable updates instantly. Overlapping classes are highlighted — never removed.
        </p>
      </div>

      {/* Academic profile */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>{needsProfile ? 'Complete Your Academic Profile' : 'Academic Profile'}</CardTitle>
          <CardDescription>
            {needsProfile
              ? 'One quick step, then choose your courses below.'
              : 'Used on your saved routine and downloads.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="personal-name">Full Name</Label>
              <Input
                id="personal-name"
                value={effectiveName}
                onChange={(e) => {
                  setProfileTouched(true);
                  setFullName(e.target.value);
                  setStudentId(effectiveStudentId);
                }}
                placeholder="Your full name"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="personal-student-id">Student ID (Optional)</Label>
              <Input
                id="personal-student-id"
                value={effectiveStudentId}
                onChange={(e) => {
                  setProfileTouched(true);
                  setStudentId(e.target.value);
                  setFullName(effectiveName);
                }}
                placeholder="e.g. 41250102674"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="personal-department">Department</Label>
              <NativeSelect
                id="personal-department"
                value={effectiveDepartmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(340px,420px)_1fr]">
        {/* Course picker */}
        <Card className="xl:sticky xl:top-24">
          <CardHeader className="pb-3">
            <CardTitle>Select Your Courses</CardTitle>
            <CardDescription>
              Verified courses grouped by semester. You can mix semesters freely.
            </CardDescription>
            <div className="relative pt-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/3 text-slate-400"
                aria-hidden="true"
              />
              <Input
                aria-label="Search courses"
                placeholder="Search by code or title…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="max-h-[70vh] space-y-5 overflow-y-auto">
            {grouped.length === 0 && (
              <p className="py-6 text-center text-sm text-slate-500">
                No verified courses match your search.
              </p>
            )}
            {grouped.map((group) => (
              <fieldset key={group.semesterLabel}>
                <legend className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  {group.semesterLabel} Semester
                  <Badge variant="secondary">{group.courses.length} courses</Badge>
                </legend>
                <ul className="space-y-2">
                  {group.courses.map((course) => {
                    const selected = isSelected(course);
                    const selection = effectiveSelections.find(
                      (s) =>
                        normalizeCourseCode(s.courseCode) === normalizeCourseCode(course.code) &&
                        (s.semesterLabel ?? '') === (course.packageSemesterLabel ?? ''),
                    );
                    const options = selected ? sectionsForCourse(schedules, course.code) : [];
                    return (
                      <li
                        key={course.id}
                        className={`rounded-lg border p-3 ${
                          selected ? 'border-blue-300 bg-blue-50' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <label className="flex cursor-pointer items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleCourse(course)}
                            className="mt-1 h-4 w-4 shrink-0 accent-[#243B70]"
                          />
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-sm font-bold text-slate-900">
                                {course.displayCode}
                              </span>
                              {course.isLab && <Badge className="px-1.5 py-0 text-[11px]">Lab</Badge>}
                              {course.credits ? (
                                <span className="text-xs text-slate-500">
                                  {course.credits} credit{course.credits === 1 ? '' : 's'}
                                </span>
                              ) : null}
                            </span>
                            {course.title && (
                              <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">
                                {course.title}
                              </span>
                            )}
                          </span>
                        </label>
                        {selected && selection && (
                          <div className="mt-2.5 pl-6">
                            {options.length === 0 ? (
                              <p className="flex items-start gap-1.5 text-xs text-amber-700">
                                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                No published schedule for this course yet. It will appear in your
                                routine once administrators publish it.
                              </p>
                            ) : (
                              <>
                                <Label
                                  htmlFor={`section-${course.id}`}
                                  className="text-xs text-slate-600"
                                >
                                  Section you attend
                                </Label>
                                <NativeSelect
                                  id={`section-${course.id}`}
                                  className="mt-1 h-9"
                                  value={selection.sectionLabel}
                                  onChange={(e) => changeSection(selection, e.target.value)}
                                >
                                  {options.map((option) => (
                                    <option key={option.sectionLabel} value={option.sectionLabel}>
                                      Section {option.sectionLabel}, {' '}
                                      {option.entries
                                        .map((en) => DAY_LABELS[en.dayOfWeek].slice(0, 3))
                                        .join(', ')}
                                    </option>
                                  ))}
                                </NativeSelect>
                              </>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            ))}
          </CardContent>
        </Card>

        {/* Generated routine */}
        <div className="min-w-0 space-y-4">
          <Card>
            <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-lg font-semibold text-slate-900">
                  {effectiveSelections.length} course
                  {effectiveSelections.length === 1 ? '' : 's'} selected
                  {totalCredits > 0 ? `, ${totalCredits} credits` : ''}
                </p>
                <p className="text-sm text-slate-500">
                  {routineSchedules.length} published class
                  {routineSchedules.length === 1 ? '' : 'es'} per week
                  {routine.conflicts.length > 0
                    ? `, ${routine.conflicts.length} conflict${routine.conflicts.length === 1 ? '' : 's'}`
                    : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={routineSchedules.length === 0}
                  onClick={() => {
                    setExportFormat('png');
                    setExportOpen(true);
                  }}
                >
                  <ImageDown className="h-4 w-4" aria-hidden="true" /> Download PNG
                </Button>
                <Button
                  variant="outline"
                  disabled={routineSchedules.length === 0}
                  onClick={() => {
                    setExportFormat('pdf');
                    setExportOpen(true);
                  }}
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" /> Download PDF
                </Button>
                {effectiveSelections.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelections([]);
                      setFeedback(null);
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Clear
                  </Button>
                )}
                <Button variant="success" className="px-6" onClick={() => void handleSave()} disabled={saving}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {saving ? 'Saving…' : 'Save My Routine'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {feedback && (
            <p
              role="status"
              className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-sm ${
                feedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {feedback.type === 'ok' && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {feedback.text}
            </p>
          )}

          {routine.conflicts.length > 0 && (
            <section
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 p-5"
              aria-label="Timetable conflicts"
            >
              <h2 className="flex items-center gap-2 text-base font-semibold text-red-800">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                Timetable Conflict{routine.conflicts.length === 1 ? '' : 's'} — Action Needed
              </h2>
              <p className="mt-1 text-sm text-red-700">
                These selected classes overlap. Both are shown in your routine below; change a
                section or course to resolve the clash.
              </p>
              <ul className="mt-3 space-y-2">
                {routine.conflicts.map((conflict, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-red-200 bg-white px-3.5 py-2.5 text-sm text-slate-800"
                  >
                    <span className="font-semibold">{DAY_LABELS[conflict.dayOfWeek]}:</span>{' '}
                    {conflict.a.schedule.courseCode} (Section {conflict.a.schedule.sectionLabel},{' '}
                    {conflict.a.schedule.timeLabel}, Room {conflict.a.schedule.roomNumber}) overlaps{' '}
                    {conflict.b.schedule.courseCode} (Section {conflict.b.schedule.sectionLabel},{' '}
                    {conflict.b.schedule.timeLabel}, Room {conflict.b.schedule.roomNumber}).
                  </li>
                ))}
              </ul>
            </section>
          )}

          {routine.unmatched.length > 0 && (
            <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              No published schedule yet for{' '}
              {routine.unmatched.map((s) => s.displayCode).join(', ')} in the chosen section.
              They stay in your selection and will appear when published.
            </p>
          )}

          {effectiveSelections.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <CalendarRange className="mx-auto h-8 w-8 text-blue-500" aria-hidden="true" />
                <p className="mt-3 text-lg font-semibold text-slate-900">
                  No courses selected yet
                </p>
                <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-500">
                  Tick the courses you are taking this term — from any semester — and your personal
                  weekly timetable will appear here.
                </p>
              </CardContent>
            </Card>
          ) : routineSchedules.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-lg font-semibold text-slate-900">
                  No published classes for your selection yet
                </p>
                <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-500">
                  Your courses are saved in the list, but none has a published schedule in the
                  chosen section right now.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <WeekStrip
                selectedDay={timelineDay}
                onSelect={setTimelineDay}
                counts={Object.fromEntries(
                  ROUTINE_DAYS.map((day) => [
                    day,
                    routineSchedules.filter((entry) => entry.dayOfWeek === day).length,
                  ]),
                )}
              />
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                {DAY_LABELS[timelineDay]}
              </h2>
              {routineSchedules.filter((entry) => entry.dayOfWeek === timelineDay).length === 0 ? (
                <p className="rounded-3xl border border-slate-100 bg-white p-6 text-center text-sm text-slate-500 shadow-soft">
                  No classes on {DAY_LABELS[timelineDay]} in your personalized routine.
                </p>
              ) : (
                <div className="space-y-3">
                  {routineSchedules
                    .filter((entry) => entry.dayOfWeek === timelineDay)
                    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
                    .map((entry, index, dayEntries) => {
                      const prev = dayEntries[index - 1];
                      const gap = prev
                        ? timeToMinutes(entry.startTime) - timeToMinutes(prev.endTime)
                        : 0;
                      return (
                        <div key={entry.id} className="space-y-3">
                          {gap >= 15 && <BreakRow minutes={gap} />}
                          <TimelineClassCard
                            entry={entry}
                            timing={classTimings(routineSchedules).get(entry.id) ?? null}
                            showSection
                            conflicting={routine.conflictingScheduleIds.has(entry.id)}
                          />
                        </div>
                      );
                    })}
                </div>
              )}
              <h2 className="pt-2 text-xl font-extrabold tracking-tight text-slate-900">Full Week</h2>
              <WeeklyTimetable
                schedules={routineSchedules}
                conflictingIds={routine.conflictingScheduleIds}
                showSection
              />
              <TimetableLegend showConflict={routine.conflicts.length > 0} />
            </div>
          )}
        </div>
      </div>

      <RoutineExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        initialFormat={exportFormat}
        info={{
          departmentName:
            departments.find((d) => d.id === effectiveDepartmentId)?.name ??
            'Northern University Bangladesh',
          subtitle: `Personalized Routine${effectiveName ? ` — ${effectiveName}` : ''}`,
          pillLabel: effectiveName || 'My Routine',
          showSection: true,
        }}
        schedules={routineSchedules}
        fileBaseName="nub-connect-my-routine"
      />
    </div>
  );
}
