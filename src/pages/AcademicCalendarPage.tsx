import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildMonthCalendarGrid,
  EVENT_CATEGORY_LABELS,
  filterAcademicEvents,
  findConflictingCalendarEvents,
  getEventsForMonth,
  getUpcomingEvents,
} from '../lib/calendar';
import type { AcademicEvent, EventCategory } from '../types/academic';
import { EventDateBlock, EventTimingBadge } from '../components/EventDate';
import { eventTiming } from '../lib/calendar';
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
  Badge,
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

export const CATEGORY_STYLES: Record<
  EventCategory,
  { chip: string; dot: string; badge: 'default' | 'success' | 'warning' | 'danger' | 'secondary' }
> = {
  registration: { chip: 'bg-blue-100 text-blue-900 hover:bg-blue-200', dot: 'bg-blue-500', badge: 'default' },
  examination: { chip: 'bg-red-100 text-red-900 hover:bg-red-200', dot: 'bg-red-500', badge: 'danger' },
  holiday: { chip: 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200', dot: 'bg-emerald-500', badge: 'success' },
  deadline: { chip: 'bg-amber-100 text-amber-900 hover:bg-amber-200', dot: 'bg-amber-500', badge: 'warning' },
  academic_activity: { chip: 'bg-slate-100 text-slate-800 hover:bg-slate-200', dot: 'bg-slate-400', badge: 'secondary' },
};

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
  const [currentMonth, setCurrentMonth] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const monthInitialized = useRef(false);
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

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const upcomingEvents = useMemo(
    () => getUpcomingEvents(deptEvents, todayIso, 5),
    [deptEvents, todayIso],
  );

  // Open on the month of the next upcoming event when the current month is empty.
  useEffect(() => {
    if (monthInitialized.current || deptEvents.length === 0) return;
    monthInitialized.current = true;
    const next = getUpcomingEvents(deptEvents, todayIso, 1)[0];
    if (next) {
      const [year, month] = next.startDate.split('-').map(Number);
      if (year && month) setCurrentMonth({ year, month: month - 1 });
    }
  }, [deptEvents, todayIso]);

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
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-96 w-full rounded-lg" />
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
            <p className="section-label">Important Dates</p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Academic Calendar
          </h1>
          <p className="text-sm text-slate-600">
            {activeDept.name}
            {currentSemester && (
              <>
                {', '}
                <span className="font-medium text-slate-800">{currentSemester.name}</span>
              </>
            )}
          </p>
        </div>
        {currentSemester?.lastUpdatedDisplay && (
          <div className="text-xs text-slate-500">
            Last updated {currentSemester.lastUpdatedDisplay}
          </div>
        )}
      </div>

      {/* Pending Commencement Date Conflict Notice */}
      {pendingConflicts.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-1">
          <div className="font-semibold">
            Date Verification Pending: Class Commencement Date
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            The official class commencement date is being confirmed. It will appear here once
            verified.
          </p>
        </div>
      )}

      {/* Upcoming events */}
      <section aria-label="Upcoming academic events" className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Upcoming Events</h2>
        {upcomingEvents.length === 0 ? (
          <Card>
            <CardContent className="p-5 text-sm text-slate-500">
              No upcoming verified events. Published dates will appear here.
            </CardContent>
          </Card>
        ) : (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {upcomingEvents.map((ev, index) => {
              const urgent = eventTiming(ev, todayIso)?.urgent;
              return (
                <li key={ev.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(ev)}
                    className={`flex w-full items-center gap-4 rounded-3xl border p-4 text-left shadow-soft transition hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                      urgent
                        ? 'border-amber-300 bg-amber-50'
                        : 'border-slate-200 bg-white hover:border-blue-300'
                    }`}
                  >
                    <EventDateBlock event={ev} />
                    <span className="min-w-0 flex-1">
                      {index === 0 && (
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-widest text-amber-700">
                          Next up
                        </span>
                      )}
                      <span className="block text-base font-bold leading-snug text-slate-900">
                        {ev.title}
                      </span>
                      <span className="mt-1 block text-sm font-semibold text-slate-700">
                        {ev.dateDisplay}
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant={CATEGORY_STYLES[ev.category].badge}>
                          {EVENT_CATEGORY_LABELS[ev.category]}
                        </Badge>
                        <EventTimingBadge event={ev} todayIso={todayIso} />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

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

          <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-slate-100 p-1 w-fit">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3.5 py-2 rounded-full text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'bg-blue-700 text-white shadow-md'
                    : 'text-slate-700 hover:bg-white hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500" aria-label="Category legend">
            {(Object.keys(CATEGORY_STYLES) as EventCategory[]).map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${CATEGORY_STYLES[cat].dot}`} aria-hidden="true" />
                {EVENT_CATEGORY_LABELS[cat]}
              </span>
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
                const isToday = iso === todayIso;
                return (
                  <div
                    key={iso}
                    aria-current={isToday ? 'date' : undefined}
                    className={`min-h-[72px] rounded-lg border p-1.5 flex flex-col gap-1 ${
                      isToday
                        ? 'border-blue-700 bg-blue-50 ring-1 ring-blue-700'
                        : dayEvents.length > 0
                          ? 'border-blue-200 bg-blue-50/30'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <span className={`text-[11px] tabular-nums ${isToday ? 'font-bold text-blue-800' : 'font-medium text-slate-700'}`}>
                      {dayNum}
                      {isToday && <span className="ml-1 font-semibold">Today</span>}
                    </span>
                    <div className="space-y-0.5 overflow-hidden">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          title={ev.title}
                          className={`w-full text-left text-[11px] leading-tight truncate rounded px-1 py-0.5 font-medium cursor-pointer ${CATEGORY_STYLES[ev.category].chip}`}
                        >
                          {ev.title}
                        </button>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-[11px] text-slate-500 px-1">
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
            <CardTitle>{currentSemester?.name ?? 'Academic'} Schedule</CardTitle>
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
                  <li key={ev.id} className={`py-4 ${ev.endDate < todayIso ? 'opacity-55' : ''}`}>
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className="w-full text-left group space-y-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-md p-1 -m-1"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-blue-700 px-3 py-1 text-[13px] font-bold tabular-nums text-white">
                          {ev.dateDisplay}
                        </span>
                        <Badge variant={CATEGORY_STYLES[ev.category].badge}>
                          {EVENT_CATEGORY_LABELS[ev.category]}
                        </Badge>
                        <EventTimingBadge event={ev} todayIso={todayIso} />
                      </div>
                      <div className="text-[15px] font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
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
                <DialogTitle className="text-xl font-extrabold tracking-tight">
                  {selectedEvent.title}
                </DialogTitle>
                <DialogDescription>{EVENT_CATEGORY_LABELS[selectedEvent.category]}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-4">
                  <EventDateBlock event={selectedEvent} />
                  <div className="min-w-0">
                    <div className="text-lg font-extrabold leading-snug text-slate-900">
                      {selectedEvent.dateDisplay}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant={CATEGORY_STYLES[selectedEvent.category].badge}>
                        {EVENT_CATEGORY_LABELS[selectedEvent.category]}
                      </Badge>
                      <EventTimingBadge event={selectedEvent} todayIso={todayIso} />
                    </div>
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
