import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildMonthCalendarGrid,
  EVENT_CATEGORY_LABELS,
  filterAcademicEvents,
  findConflictingCalendarEvents,
  getEventsForMonth,
} from '../lib/calendar';
import type { AcademicEvent, EventCategory } from '../types/academic';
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
  Skeleton,
} from '../components/ui/primitives';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CATEGORIES: Array<{ id: EventCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'registration', label: 'Registration' },
  { id: 'examination', label: 'Examination' },
  { id: 'deadline', label: 'Deadlines' },
  { id: 'holiday', label: 'Holidays' },
  { id: 'academic_activity', label: 'Academic Activities' },
];

export function AcademicCalendarPage() {
  const {
    bundle,
    loadingBundle,
    bundleError,
    refreshBundle,
    selectedDepartmentId,
    setSelectedDepartmentId,
  } = useApp();

  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentMonth, setCurrentMonth] = useState<{ year: number; month: number }>({
    year: 2027,
    month: 0, // January 2027
  });
  const [selectedEvent, setSelectedEvent] = useState<AcademicEvent | null>(null);

  const departments = bundle?.departments ?? [];
  const activeDept = departments.find((d) => d.id === selectedDepartmentId);
  const currentSemester = bundle?.semesters.find(
    (s) => s.departmentId === selectedDepartmentId && s.isCurrent,
  );

  const deptEvents = useMemo(
    () => (bundle?.events ?? []).filter((e) => e.departmentId === selectedDepartmentId),
    [bundle, selectedDepartmentId],
  );

  const verifiedEvents = useMemo(
    () =>
      filterAcademicEvents(deptEvents, {
        category: categoryFilter,
        search: searchQuery,
        includeUnverified: false,
      }),
    [deptEvents, categoryFilter, searchQuery],
  );

  const pendingConflicts = useMemo(
    () => findConflictingCalendarEvents(deptEvents),
    [deptEvents],
  );

  const monthCells = useMemo(
    () => buildMonthCalendarGrid(currentMonth.year, currentMonth.month),
    [currentMonth],
  );

  const monthEvents = useMemo(
    () => getEventsForMonth(verifiedEvents, currentMonth.year, currentMonth.month),
    [verifiedEvents, currentMonth],
  );

  const shiftMonth = (delta: number) => {
    setCurrentMonth((prev) => {
      const dt = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() };
    });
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
          <CardTitle>Unable to load academic calendar</CardTitle>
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
          <CardTitle>Academic Calendar Unavailable</CardTitle>
          <CardDescription>
            Only the Department of CSE currently has a published Spring 2027 academic calendar.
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
      {/* Header */}
      <div className="page-heading flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="eyebrow">Dates and milestones</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Academic Calendar
          </h1>
          <p className="text-sm text-slate-600">
            {activeDept.name} ·{' '}
            <span className="font-mono tabular-nums font-medium text-slate-800">
              {currentSemester?.name ?? 'Spring 2027'}
            </span>
          </p>
        </div>
        <div className="text-xs text-slate-500">
          Source: CSE Registration Package (Spring 2027) · Updated{' '}
          {currentSemester?.lastUpdatedDisplay ?? 'Spring 2027'}
        </div>
      </div>

      {/* Pending Commencement Date Conflict Notice */}
      {pendingConflicts.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-1">
          <div className="font-semibold">
            Date Verification Pending: Class Commencement Date
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            The Spring 2027 Registration Package contains conflicting class commencement dates
            between ID Holder-41 and Program ID 42 booklets. Neither date is published automatically;
            an authorized administrator must confirm the official date in the Verification Console.
          </p>
        </div>
      )}

      {/* Search & Category Filter Bar */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-end gap-4 justify-between">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="calendar-search">Search Events</Label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                />
                <Input
                  id="calendar-search"
                  placeholder="Search exams, registration, tuition fees, holidays..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {verifiedEvents.length} verified events matching filters
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Monthly Calendar + Event List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <CardTitle>
                {MONTH_NAMES[currentMonth.month]} {currentMonth.year}
              </CardTitle>
              <CardDescription>Click any highlighted event to inspect details</CardDescription>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>

          <CardContent className="pt-4">
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 pb-2">
              {WEEKDAY_HEADERS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((iso, idx) => {
                if (!iso) {
                  return <div key={`empty-${idx}`} className="min-h-[72px] rounded-lg bg-slate-50/50" />;
                }
                const dayNum = Number(iso.slice(8, 10));
                const dayEvents = monthEvents.filter(
                  (ev) => ev.startDate <= iso && ev.endDate >= iso,
                );
                const hasDeadline = dayEvents.some((ev) => ev.category === 'deadline');
                return (
                  <div
                    key={iso}
                    className={`min-h-[72px] rounded-lg border p-1.5 flex flex-col gap-1 ${
                      hasDeadline
                        ? 'border-amber-300 bg-amber-50/40'
                        : dayEvents.length > 0
                          ? 'border-blue-200 bg-blue-50/30'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <span className="font-mono text-[11px] font-medium text-slate-700 tabular-nums">
                      {dayNum}
                    </span>
                    <div className="space-y-0.5 overflow-hidden">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          title={ev.title}
                          className={`w-full text-left text-[10px] leading-tight truncate rounded px-1 py-0.5 font-medium cursor-pointer ${
                            ev.category === 'deadline'
                              ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                              : ev.category === 'examination'
                                ? 'bg-blue-100 text-blue-900 hover:bg-blue-200'
                                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                          }`}
                        >
                          {ev.title}
                        </button>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-[10px] text-slate-500 px-1">
                          +{dayEvents.length - 2} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Chronological Event List */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle>Spring 2027 Schedule</CardTitle>
            <CardDescription>Verified dates and academic deadlines</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {verifiedEvents.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No verified events match your current filters.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto pr-1">
                {verifiedEvents.map((ev) => (
                  <li key={ev.id} className="py-4">
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className="w-full text-left group space-y-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-md p-1 -m-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-medium ${
                            ev.category === 'deadline'
                              ? 'text-amber-700'
                              : ev.category === 'examination'
                                ? 'text-blue-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {EVENT_CATEGORY_LABELS[ev.category]}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 font-medium">
                          {ev.dateDisplay}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-900 group-hover:text-blue-700 transition-colors">
                        {ev.title}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Event Detail Modal */}
      <Dialog
        open={Boolean(selectedEvent)}
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null);
        }}
      >
        <DialogContent>
          {selectedEvent && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedEvent.title}</DialogTitle>
                <DialogDescription>
                  {EVENT_CATEGORY_LABELS[selectedEvent.category]} · {selectedEvent.dateDisplay}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs">
                  <div>
                    <span className="text-slate-500">Start Date:</span>{' '}
                    <span className="font-mono text-slate-900">{selectedEvent.startDate}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">End Date:</span>{' '}
                    <span className="font-mono text-slate-900">{selectedEvent.endDate}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Source Booklet:</span>{' '}
                    <span className="text-slate-900">
                      {selectedEvent.sourceDocument ?? 'CSE Registration Package'}
                      {selectedEvent.sourcePage ? ` (Page ${selectedEvent.sourcePage})` : ''}
                    </span>
                  </div>
                </div>
                {selectedEvent.description && (
                  <p className="text-sm text-slate-700">{selectedEvent.description}</p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
