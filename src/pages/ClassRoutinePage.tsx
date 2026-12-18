import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronRight,
  FileDown,
  ImageDown,
  Printer,
  CalendarRange,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { publishedSectionLabels } from '../components/RoutineSelection';
import { RoutineExportDialog, type ExportFormat } from '../components/RoutineExportDialog';
import {
  ClassCard,
  DAY_LABELS,
  TimetableLegend,
  WeeklyTimetable,
  classTimings,
  facultyLabel,
  todayRoutineDay,
} from '../components/Timetable';
import {
  filterSchedules,
  getDailyRoutineChronological,
  ROUTINE_DAYS,
} from '../lib/routine';
import { parseSectionLabel, semesterOrdinal } from '../lib/personalRoutine';
import { ROUTINE_SPECIAL_NOTE } from '../data/routineSeed';
import { submitRoutineReport } from '../services/firestoreService';
import type { ClassSchedule, DayOfWeek } from '../types/academic';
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
  Textarea,
} from '../components/ui/primitives';

export function ClassRoutinePage() {
  const {
    bundle,
    loadingBundle,
    bundleError,
    refreshBundle,
    selectedDepartmentId,
    setSelectedDepartmentId,
    selectedSemesterId,
    setSelectedSemesterId,
    selectedSectionLabel,
    saveRoutineSelection,
    firebaseUser,
    signIn,
    setActivePage,
  } = useApp();

  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(
    () => todayRoutineDay() ?? 'SATURDAY',
  );

  // Report Issue Dialog state (preserved)
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ClassSchedule | null>(null);
  const [reportCourseCode, setReportCourseCode] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportStatus, setReportStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  const departments = bundle?.departments ?? [];
  const activeDept = departments.find((d) => d.id === selectedDepartmentId);
  const semesters = useMemo(
    () =>
      (bundle?.semesters ?? []).filter(
        (s) => s.departmentId === selectedDepartmentId && s.isPublished,
      ),
    [bundle, selectedDepartmentId],
  );
  const activeSemester =
    semesters.find((s) => s.id === selectedSemesterId) ??
    semesters.find((s) => s.isCurrent) ??
    semesters[0];

  const availableSections = useMemo(
    () => publishedSectionLabels(bundle, selectedDepartmentId, activeSemester?.id ?? ''),
    [bundle, selectedDepartmentId, activeSemester?.id],
  );

  const effectiveSection = availableSections.includes(selectedSectionLabel)
    ? selectedSectionLabel
    : (availableSections[0] ?? '');
  const sectionLevel = parseSectionLabel(effectiveSection)?.semester;

  const filteredSchedules = useMemo(() => {
    if (!bundle || !activeSemester || !effectiveSection) return [];
    return filterSchedules(bundle.schedules, {
      departmentId: selectedDepartmentId,
      semesterId: activeSemester.id,
      sectionLabel: effectiveSection,
    });
  }, [bundle, selectedDepartmentId, activeSemester, effectiveSection]);

  const dailyClasses = useMemo(
    () => getDailyRoutineChronological(filteredSchedules, selectedDay),
    [filteredSchedules, selectedDay],
  );
  const timings = classTimings(filteredSchedules);
  const today = todayRoutineDay();

  const handleSectionChange = (label: string) => {
    if (!activeSemester) return;
    saveRoutineSelection({
      departmentId: selectedDepartmentId,
      semesterId: activeSemester.id,
      sectionLabel: label,
    });
  };

  const openExport = (format: ExportFormat) => {
    setExportFormat(format);
    setExportOpen(true);
  };

  const openReportDialog = (sched?: ClassSchedule) => {
    setReportTarget(sched ?? null);
    setReportCourseCode(sched?.courseCode ?? '');
    setReportDescription('');
    setReportStatus(null);
    setReportOpen(true);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (reportDescription.trim().length < 5) {
      setReportStatus({ type: 'err', text: 'Please describe the issue in at least 5 characters.' });
      return;
    }
    setSubmittingReport(true);
    setReportStatus(null);
    try {
      await submitRoutineReport({
        reporterUid: firebaseUser.uid,
        reporterEmail: firebaseUser.email ?? '',
        scheduleId: reportTarget?.id,
        sectionLabel: effectiveSection,
        courseCode: reportCourseCode.trim() || undefined,
        issueDescription: reportDescription,
      });
      setReportStatus({
        type: 'ok',
        text: 'Issue report submitted for administrator verification.',
      });
      setReportDescription('');
    } catch (err) {
      setReportStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit report.',
      });
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loadingBundle) {
    return (
      <div className="space-y-6" aria-label="Loading class routine">
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-96 w-full rounded-lg" />
      </div>
    );
  }

  if (bundleError) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Unable to load class routine</CardTitle>
          <CardDescription>{bundleError}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void refreshBundle()}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  if (activeDept?.status !== 'active') {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Class Routine Coming Soon</CardTitle>
          <CardDescription>
            {activeDept?.name ?? 'This department'} is scheduled for a future release. Only the
            Department of Computer Science and Engineering is active right now.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => setSelectedDepartmentId('cse')}>Switch to CSE</Button>
        </CardContent>
      </Card>
    );
  }

  const sectionsByLevel = new Map<number | 'other', string[]>();
  for (const label of availableSections) {
    const level = parseSectionLabel(label)?.semester ?? 'other';
    const list = sectionsByLevel.get(level) ?? [];
    list.push(label);
    sectionsByLevel.set(level, list);
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="no-print flex items-center gap-1 text-sm text-slate-500">
        <button
          type="button"
          onClick={() => setActivePage('home')}
          className="rounded px-1 py-0.5 font-medium hover:text-slate-900"
        >
          Home
        </button>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
        <span aria-current="page" className="px-1 py-0.5 font-semibold text-slate-800">
          Class Routine
        </span>
      </nav>

      {/* Header */}
      <div className="page-heading">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Class Routine
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">{activeDept.name}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {effectiveSection && (
                <span className="rounded-full bg-blue-700 px-4 py-1.5 text-sm font-extrabold text-white shadow-md shadow-blue-700/25">
                  Section {effectiveSection}
                </span>
              )}
              {sectionLevel && (
                <span className="rounded-full bg-blue-100 px-3.5 py-1.5 text-sm font-bold text-blue-800">
                  {semesterOrdinal(sectionLevel)} Semester
                </span>
              )}
              {activeSemester && (
                <span className="rounded-full bg-emerald-100 px-3.5 py-1.5 text-sm font-bold text-emerald-800">
                  {activeSemester.name}
                </span>
              )}
            </div>
            {activeSemester?.lastUpdatedDisplay && (
              <p className="text-xs text-slate-500">
                Last updated: {activeSemester.lastUpdatedDisplay}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button
              className="px-6"
              onClick={() => openExport('png')}
              disabled={filteredSchedules.length === 0}
            >
              <ImageDown className="h-4 w-4" aria-hidden="true" />
              Download PNG
            </Button>
            <Button
              variant="outline"
              className="px-6"
              onClick={() => openExport('pdf')}
              disabled={filteredSchedules.length === 0}
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Download PDF
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </Button>
            <Button variant="ghost" onClick={() => openReportDialog()}>
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              Report Issue
            </Button>
          </div>
        </div>
      </div>

      {/* Personalized routine banner */}
      <section className="no-print flex flex-col gap-4 rounded-lg border border-blue-200 bg-blue-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <CalendarRange className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Taking courses from different semesters?
            </h2>
            <p className="mt-0.5 max-w-xl text-sm leading-relaxed text-slate-600">
              Want a personalized routine based on the courses you actually take? Sign in and
              create your custom routine.
            </p>
          </div>
        </div>
        <Button
          variant="success"
          size="lg"
          className="shrink-0"
          onClick={() => {
            if (firebaseUser) setActivePage('my-routine');
            else void signIn();
          }}
        >
          Create Custom Routine
        </Button>
      </section>

      {/* Compact switcher + view toggle */}
      <Card className="no-print">
        <CardContent className="flex flex-col justify-between gap-4 p-4 sm:p-5 lg:flex-row lg:items-end">
          <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="routine-dept">Department</Label>
              <NativeSelect
                id="routine-dept"
                value={selectedDepartmentId}
                onChange={(e) => setSelectedDepartmentId(e.target.value)}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id} disabled={d.status !== 'active'}>
                    {d.code} — {d.shortName}
                    {d.status === 'upcoming' ? ' (Upcoming)' : ''}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="routine-term">Academic Term</Label>
              <NativeSelect
                id="routine-term"
                value={activeSemester?.id ?? ''}
                onChange={(e) => setSelectedSemesterId(e.target.value)}
                disabled={semesters.length === 0}
              >
                {semesters.length === 0 && <option value="">No term published</option>}
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="routine-section">Section</Label>
              <NativeSelect
                id="routine-section"
                value={effectiveSection}
                onChange={(e) => handleSectionChange(e.target.value)}
                disabled={availableSections.length === 0}
              >
                {availableSections.length === 0 && <option value="">No sections published</option>}
                {[...sectionsByLevel.entries()].map(([level, labels]) =>
                  level === 'other' ? (
                    labels.map((label) => (
                      <option key={label} value={label}>
                        Section {label}
                      </option>
                    ))
                  ) : (
                    <optgroup key={level} label={`${semesterOrdinal(level)} Semester`}>
                      {labels.map((label) => (
                        <option key={label} value={label}>
                          Section {label}
                        </option>
                      ))}
                    </optgroup>
                  ),
                )}
              </NativeSelect>
            </div>
          </div>

          <div
            className="flex items-center gap-1 self-start rounded-2xl bg-slate-100 p-1 lg:self-end"
            role="tablist"
            aria-label="Routine view"
          >
            {(
              [
                ['weekly', 'Weekly Timetable'],
                ['daily', 'Daily View'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={viewMode === mode}
                onClick={() => setViewMode(mode)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                  viewMode === mode
                    ? 'bg-blue-700 text-white shadow-md'
                    : 'text-slate-700 hover:bg-white hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Print header */}
      <div className="mb-4 hidden border-b border-slate-300 pb-3 print:block">
        <div className="text-xl font-bold">
          NUB Connect — {activeDept.name} Class Routine
        </div>
        <div className="text-sm text-slate-700">
          {activeSemester?.name}, Section {effectiveSection}
        </div>
      </div>

      {activeSemester && !activeSemester.routinePublished ? (
        <Card>
          <CardHeader>
            <CardTitle>Routine Not Published</CardTitle>
            <CardDescription>
              The routine for {activeSemester.name} is currently unpublished while administrators
              review updates.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : filteredSchedules.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No Classes Found</CardTitle>
            <CardDescription>
              No verified routine entries were found
              {effectiveSection ? ` for Section ${effectiveSection}` : ''}. Try another section,
              or check back once the routine is published.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : viewMode === 'weekly' ? (
        <div className="space-y-3">
          <WeeklyTimetable schedules={filteredSchedules} />
          <TimetableLegend />
          <p className="text-xs text-slate-400 md:hidden">
            Tip: swipe the timetable sideways to see all days, or use Daily View.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-100 p-1 sm:w-fit">
            {ROUTINE_DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                aria-pressed={selectedDay === day}
                className={`whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-bold transition-colors cursor-pointer sm:text-sm ${
                  selectedDay === day
                    ? 'bg-blue-700 text-white shadow-md'
                    : 'text-slate-700 hover:bg-white hover:text-slate-900'
                }`}
              >
                {DAY_LABELS[day]}
                {day === today && <span className="ml-1.5 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-white">Today</span>}
              </button>
            ))}
          </div>

          <Card>
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle>
                {DAY_LABELS[selectedDay]} — Section {effectiveSection}
                {selectedDay === today && (
                  <Badge variant="default" className="ml-2 align-middle">Today</Badge>
                )}
              </CardTitle>
              <CardDescription>Chronological schedule for {activeSemester?.name}</CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              {dailyClasses.length === 0 ? (
                <div className="space-y-1 py-8 text-center">
                  <p className="text-sm font-medium text-slate-900">
                    No classes scheduled on {DAY_LABELS[selectedDay]}
                  </p>
                  <p className="text-xs text-slate-500">
                    Section {effectiveSection} has no timetable entries for this day.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {dailyClasses.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <ClassCard entry={item} timing={timings.get(item.id) ?? null} />
                        <p className="mt-1.5 text-xs text-slate-500">
                          Faculty: {facultyLabel(item) ?? 'Not listed in source routine'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="rounded-xl bg-blue-50 px-3 py-1.5 text-sm font-bold tabular-nums text-blue-800">
                          {item.timeLabel}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="no-print"
                          onClick={() => openReportDialog(item)}
                        >
                          Report
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Source footnote (preserved) */}
      <div className="space-y-1 rounded-3xl border border-slate-100 bg-white shadow-soft px-4 py-3 text-xs leading-relaxed text-slate-600">
        <p>
          <span className="font-medium text-slate-900">Course Note:</span> {ROUTINE_SPECIAL_NOTE}
        </p>
        <p>
          Section labels (e.g., 2A, 5B, 10H) represent timetable identifiers and are maintained
          independently of course-package group ranges.
        </p>
      </div>

      <RoutineExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        initialFormat={exportFormat}
        info={{
          departmentName: activeDept.name,
          termName: activeSemester?.name,
          subtitle: `Section ${effectiveSection}${sectionLevel ? `, ${semesterOrdinal(sectionLevel)} Semester` : ''}`,
          pillLabel: `Section ${effectiveSection}`,
        }}
        schedules={filteredSchedules}
        fileBaseName={`nub-connect-routine-section-${effectiveSection.replace(/[^a-z0-9_-]/gi, '-')}`}
      />

      {/* Report Routine Issue Modal (preserved) */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Routine Discrepancy</DialogTitle>
            <DialogDescription>
              Flag an incorrect room, time slot, faculty initial, or course code for administrator
              review.
            </DialogDescription>
          </DialogHeader>

          {!firebaseUser ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Please sign in with Google to submit a verified discrepancy report.
              </p>
              <Button size="lg" className="w-full sm:w-auto" onClick={() => void signIn()}>Sign In with Google</Button>
            </div>
          ) : (
            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
                <div>
                  <span className="font-medium text-slate-900">Section:</span> {effectiveSection}
                </div>
                <div>
                  <span className="font-medium text-slate-900">Semester:</span>{' '}
                  {activeSemester?.name}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="report-course">Course Code (Optional)</Label>
                <Input
                  id="report-course"
                  placeholder="e.g. CSE2215"
                  value={reportCourseCode}
                  onChange={(e) => setReportCourseCode(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="report-desc">Issue Details</Label>
                <Textarea
                  id="report-desc"
                  placeholder="Describe what needs correction (e.g. room changed to 404 or lab timing discrepancy)..."
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  required
                />
              </div>

              {reportStatus && (
                <div
                  role="status"
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    reportStatus.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {reportStatus.text}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setReportOpen(false)}>
                  Close
                </Button>
                <Button type="submit" disabled={submittingReport}>
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
