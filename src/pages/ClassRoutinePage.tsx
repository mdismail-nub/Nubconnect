import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { AlertCircle, Download, Printer } from 'lucide-react';
import { RoutineDownloadSheet } from './RoutineDownloadSheet';
import { useApp } from '../context/AppContext';
import {
  filterSchedules,
  getDailyRoutineChronological,
  ROUTINE_DAYS,
  ROUTINE_SLOTS,
  sortSectionLabels,
} from '../lib/routine';
import { ROUTINE_SPECIAL_NOTE } from '../data/routineSeed';
import { submitRoutineReport } from '../services/firestoreService';
import type { ClassSchedule, DayOfWeek } from '../types/academic';
import {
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

const DAY_LABELS: Record<DayOfWeek, string> = {
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
};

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
    firebaseUser,
    signIn,
  } = useApp();

  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedSection, setSelectedSection] = useState<string>('5B');
  const [downloadingRoutine, setDownloadingRoutine] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const downloadSheetRef = useRef<HTMLDivElement>(null);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('SATURDAY');

  // Report Issue Dialog state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ClassSchedule | null>(null);
  const [reportCourseCode, setReportCourseCode] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportStatus, setReportStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  const departments = bundle?.departments ?? [];
  const activeDept = departments.find((d) => d.id === selectedDepartmentId);
  const semesters = useMemo(
    () => (bundle?.semesters ?? []).filter((s) => s.departmentId === selectedDepartmentId),
    [bundle, selectedDepartmentId],
  );
  const activeSemester =
    semesters.find((s) => s.id === selectedSemesterId) ?? semesters[0];

  const availableSections = useMemo(() => {
    if (!bundle || !activeSemester) return [];
    const fromSections = bundle.sections
      .filter((sec) => sec.departmentId === selectedDepartmentId && sec.semesterId === activeSemester.id && sec.isPublished)
      .map((sec) => sec.label);
    if (fromSections.length > 0) return sortSectionLabels(fromSections);

    const fromSchedules = Array.from(
      new Set(
        bundle.schedules
          .filter((s) => s.departmentId === selectedDepartmentId && s.semesterId === activeSemester.id && s.sectionLabel)
          .map((s) => s.sectionLabel),
      ),
    );
    return sortSectionLabels(fromSchedules);
  }, [bundle, selectedDepartmentId, activeSemester]);

  const effectiveSection = availableSections.includes(selectedSection)
    ? selectedSection
    : (availableSections[0] ?? '');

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

  const handleDownloadRoutine = async () => {
    if (!downloadSheetRef.current || !activeSemester || !effectiveSection) return;
    setDownloadingRoutine(true);
    setDownloadError('');
    try {
      const imageUrl = await toPng(downloadSheetRef.current, {
        pixelRatio: 2,
        backgroundColor: '#f8fcff',
        cacheBust: true,
        skipFonts: true,
      });
      const link = document.createElement('a');
      const fileSection = effectiveSection.replace(/[^a-z0-9_-]/gi, '-');
      link.download = `class-routine-section-${fileSection}.png`;
      link.href = imageUrl;
      link.click();
    } catch {
      setDownloadError('Unable to download the routine. Please try again.');
    } finally {
      setDownloadingRoutine(false);
    }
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
      <div className="space-y-6">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (bundleError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Unable to load class routine</CardTitle>
          <CardDescription>{bundleError}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void refreshBundle()}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  if (activeDept?.status !== 'active') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Class Routine Unavailable</CardTitle>
          <CardDescription>
            {activeDept?.name ?? 'This department'} is scheduled for a future release. Only the
            Department of CSE is active right now.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => setSelectedDepartmentId('cse')}>Switch to CSE</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="page-heading flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Class Routine
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
            A clear view of your published classes, grouped by day and section. {activeDept.name}
            {activeSemester && (
              <>
                {' · '}
                <span className="font-mono tabular-nums font-medium text-slate-800">
                  {activeSemester.name}
                </span>
                {' · '}
                <span>Last updated: {activeSemester.lastUpdatedDisplay ?? 'Spring 2027'}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openReportDialog()}
          >
            <AlertCircle className="h-4 w-4 text-slate-600" />
            Report Issue
          </Button>
          <Button variant="outline" size="sm" onClick={() => void handleDownloadRoutine()} disabled={downloadingRoutine || !effectiveSection}>
            <Download className="h-4 w-4 text-slate-600" />
            {downloadingRoutine ? 'Preparing...' : 'Download Routine'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4 text-slate-600" />
            Print Routine
          </Button>
        </div>
        {downloadError && <p role="alert" className="no-print text-sm text-red-700">{downloadError}</p>}
      </div>

      {/* Filter & View Mode Toolbar */}
      <Card className="no-print">
        <CardContent className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
            <div className="space-y-1.5">
              <Label htmlFor="routine-dept">Department</Label>
              <NativeSelect
                id="routine-dept"
                value={selectedDepartmentId}
                onChange={(e) => setSelectedDepartmentId(e.target.value)}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} {d.status === 'upcoming' ? '(Upcoming)' : ''}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="routine-sem">Semester</Label>
              <NativeSelect
                id="routine-sem"
                value={activeSemester?.id ?? ''}
                onChange={(e) => setSelectedSemesterId(e.target.value)}
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="routine-section">Timetable Section</Label>
              <NativeSelect
                id="routine-section"
                value={effectiveSection}
                onChange={(e) => setSelectedSection(e.target.value)}
              >
                {availableSections.map((sec) => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start lg:self-end">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'weekly'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Weekly Timetable
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily View
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Print Header */}
      <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
        <div className="font-display text-xl font-bold">
          NUB Connect — Department of CSE Class Routine
        </div>
        <div className="text-sm text-slate-700">
          Semester: {activeSemester?.name} · Section: {effectiveSection}
        </div>
      </div>

      {activeSemester && !activeSemester.routinePublished ? (
        <Card>
          <CardHeader>
            <CardTitle>Routine Not Published</CardTitle>
            <CardDescription>
              The routine for {activeSemester.name} is currently unpublished while administrators review updates.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : filteredSchedules.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No Classes Found</CardTitle>
            <CardDescription>
              No verified routine entries were found for Section {effectiveSection}.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : viewMode === 'weekly' ? (
        <>
          {/* Desktop Weekly Grid */}
          <div className="hidden overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="py-3 px-4 text-xs font-semibold text-slate-700 w-28">Day</th>
                  {ROUTINE_SLOTS.map((slot) => (
                    <th
                      key={slot.slotIndex}
                      className="py-3 px-3 text-xs font-semibold text-slate-700 border-l border-slate-200 min-w-[170px]"
                    >
                      <div className="font-mono tabular-nums">{slot.timeLabel}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ROUTINE_DAYS.map((day) => {
                  const dayItems = filteredSchedules.filter((s) => s.dayOfWeek === day);
                  return (
                    <tr key={day} className="align-top">
                      <th className="py-4 px-4 text-sm font-semibold text-slate-900 bg-slate-50/50">
                        <div>{DAY_LABELS[day]}</div>
                        {dayItems.length === 0 && (
                          <div className="text-xs font-normal text-slate-400 mt-1">No classes</div>
                        )}
                      </th>
                      {ROUTINE_SLOTS.map((slot) => {
                        const slotMatches = dayItems.filter((s) => s.slotIndex === slot.slotIndex);
                        return (
                          <td
                            key={slot.slotIndex}
                            className="p-2.5 border-l border-slate-200 min-h-[96px]"
                          >
                            {slotMatches.length === 0 ? (
                              <span className="text-xs text-slate-300">—</span>
                            ) : (
                              <div className="space-y-2">
                                {slotMatches.map((item) => (
                                  <div
                                    key={item.id}
                                    className={`min-h-24 rounded-xl border p-3 shadow-sm space-y-1 ${
                                      item.isLab
                                        ? 'border-blue-200 bg-blue-50/70'
                                        : 'border-emerald-100 bg-emerald-50/50'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-mono text-xs font-semibold text-slate-900">
                                        {item.courseCode}
                                      </span>
                                      <span
                                        className={`text-[11px] font-medium ${
                                          item.isLab ? 'text-blue-700' : 'text-slate-500'
                                        }`}
                                      >
                                        {item.isLab ? 'Lab' : 'Lecture'}
                                      </span>
                                    </div>
                                    {item.courseTitle && (
                                      <div className="text-xs text-slate-700 leading-snug line-clamp-2">
                                        {item.courseTitle}
                                      </div>
                                    )}
                                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5 pt-0.5">
                                      <span className="font-mono font-medium text-slate-800">
                                        Room {item.roomNumber}
                                      </span>
                                      {item.facultyInitials && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span title={item.facultyName ?? 'Faculty initials'}>
                                            {item.facultyInitials}
                                            {item.facultyName ? ` (${item.facultyName})` : ''}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Accessible Weekly Stacked Cards */}
          <div className="md:hidden space-y-4">
            {ROUTINE_DAYS.map((day) => {
              const dayItems = getDailyRoutineChronological(filteredSchedules, day);
              return (
                <Card key={day}>
                  <CardHeader className="py-3.5 px-4 border-b border-slate-100">
                    <CardTitle className="text-base">{DAY_LABELS[day]}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4">
                    {dayItems.length === 0 ? (
                      <p className="text-xs text-slate-500">No scheduled classes on this day.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {dayItems.map((item) => (
                          <div
                            key={item.id}
                            className={`rounded-2xl border p-4 shadow-sm space-y-1 ${
                              item.isLab ? 'border-blue-200 bg-blue-50/70' : 'border-emerald-100 bg-emerald-50/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono font-semibold text-slate-900">
                                {item.courseCode} · Sec {item.sectionLabel}
                              </span>
                              <span className={item.isLab ? 'text-blue-700 font-medium' : 'text-slate-500'}>
                                {item.isLab ? 'Lab Session' : 'Lecture'}
                              </span>
                            </div>
                            {item.courseTitle && (
                              <div className="text-sm font-medium text-slate-900">
                                {item.courseTitle}
                              </div>
                            )}
                            <div className="text-xs text-slate-600 font-mono tabular-nums">
                              {item.timeLabel} · Room {item.roomNumber}
                              {item.facultyInitials
                                ? ` · ${item.facultyInitials}${item.facultyName ? ` (${item.facultyName})` : ''}`
                                : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      ) : (
        /* Daily Chronological View */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 p-1 w-fit no-print">
            {ROUTINE_DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedDay === day
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {DAY_LABELS[day]}
              </button>
            ))}
          </div>

          <Card>
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle>
                {DAY_LABELS[selectedDay]} — Section {effectiveSection}
              </CardTitle>
              <CardDescription>
                Chronological schedule for {activeSemester?.name}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              {dailyClasses.length === 0 ? (
                <div className="py-8 text-center space-y-1">
                  <div className="text-sm font-medium text-slate-900">
                    No classes scheduled on {DAY_LABELS[selectedDay]}
                  </div>
                  <p className="text-xs text-slate-500">
                    Section {effectiveSection} has no timetable entries for this day.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {dailyClasses.map((item) => (
                    <li
                      key={item.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-blue-700">
                            {item.courseCode}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-600 font-medium">
                            {item.isLab ? 'Laboratory Session' : 'Lecture'}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-mono text-slate-700">Room {item.roomNumber}</span>
                        </div>
                        <div className="text-base font-semibold text-slate-900">
                          {item.courseTitle ?? item.courseCode}
                        </div>
                        <div className="text-xs text-slate-600">
                          Faculty:{' '}
                          {item.facultyInitials ? (
                            <>
                              <span className="font-mono font-medium text-slate-800">
                                {item.facultyInitials}
                              </span>
                              {item.facultyName ? ` — ${item.facultyName}` : ' (Name unverified)'}
                            </>
                          ) : (
                            'Not listed in source routine'
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-sm font-medium text-slate-900 tabular-nums">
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

      {activeSemester && (
        <RoutineDownloadSheet
          captureRef={downloadSheetRef}
          section={effectiveSection}
          schedules={filteredSchedules}
          semesterName={activeSemester.name}
        />
      )}

      {/* Source Footnote */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-1">
        <div>
          <span className="font-medium text-slate-900">Course Note:</span> {ROUTINE_SPECIAL_NOTE}
        </div>
        <div>
          Section labels (e.g., 2A, 5B, 10H) represent timetable identifiers and are maintained independently of course-package group ranges.
        </div>
      </div>

      {/* Report Routine Issue Modal */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Routine Discrepancy</DialogTitle>
            <DialogDescription>
              Flag an incorrect room, time slot, faculty initial, or course code for administrator review.
            </DialogDescription>
          </DialogHeader>

          {!firebaseUser ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Please sign in with Google to submit a verified discrepancy report.
              </p>
              <Button onClick={() => void signIn()}>Sign In with Google</Button>
            </div>
          ) : (
            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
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
