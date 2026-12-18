import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  DoorOpen,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RoutineSelectionCard } from '../components/RoutineSelection';
import { classTimings, todayRoutineDay } from '../components/Timetable';
import { EVENT_CATEGORY_LABELS, getUpcomingEvents } from '../lib/calendar';
import { filterSchedules, getDailyRoutineChronological } from '../lib/routine';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '../components/ui/primitives';

const moduleCards = [
  {
    id: 'routine' as const,
    title: 'Class Routine',
    description: "Find your department's published class schedule by semester and section.",
    action: 'View routine',
    icon: BookOpen,
  },
  {
    id: 'my-routine' as const,
    title: 'Personalized Routine',
    description: 'Create a timetable based on the courses you actually take, across semesters.',
    action: 'Create my routine',
    icon: CalendarRange,
  },
  {
    id: 'faculty' as const,
    title: 'Faculty Directory',
    description: 'Find faculty information and verified contact details.',
    action: 'Browse faculty',
    icon: Users,
  },
  {
    id: 'rooms' as const,
    title: 'Free Room Finder',
    description: 'Find confirmed available classrooms and study spaces.',
    action: 'Find a room',
    icon: DoorOpen,
  },
  {
    id: 'calendar' as const,
    title: 'Academic Calendar',
    description: 'Stay updated with registration, examinations, holidays, and deadlines.',
    action: 'View calendar',
    icon: CalendarDays,
  },
];

export function HomePage() {
  const {
    setActivePage,
    selectedDepartmentId,
    setSelectedDepartmentId,
    selectedSemesterId,
    selectedSectionLabel,
    hasStoredSelection,
    bundle,
    loadingBundle,
    bundleError,
    refreshBundle,
    firebaseUser,
    signIn,
  } = useApp();

  const departments = bundle?.departments ?? [];
  const activeDept =
    departments.find((department) => department.id === selectedDepartmentId) ?? departments[0];
  const isDeptAvailable = activeDept?.status === 'active';
  const currentSemester =
    bundle?.semesters.find(
      (semester) => semester.id === selectedSemesterId && semester.isPublished,
    ) ??
    bundle?.semesters.find(
      (semester) =>
        semester.departmentId === selectedDepartmentId && semester.isCurrent && semester.isPublished,
    );

  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const todayKey = todayRoutineDay(today);
  const homeSchedules =
    currentSemester && selectedSectionLabel
      ? filterSchedules(bundle?.schedules ?? [], {
          departmentId: selectedDepartmentId,
          semesterId: currentSemester.id,
          sectionLabel: selectedSectionLabel,
        })
      : [];
  const todayClasses = todayKey ? getDailyRoutineChronological(homeSchedules, todayKey) : [];
  const timings = classTimings(homeSchedules, today);
  const upcomingEvents = bundle
    ? getUpcomingEvents(
        bundle.events.filter((event) => event.departmentId === selectedDepartmentId),
        todayIso,
        4,
      )
    : [];
  const formattedToday = new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(today);

  if (loadingBundle) {
    return (
      <div className="space-y-8" aria-label="Loading academic information">
        <Skeleton className="mx-auto h-80 w-full max-w-3xl rounded-lg" />
        <div className="space-y-3">
          {moduleCards.map((card) => (
            <Skeleton key={card.id} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (bundleError) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Academic data is taking a moment</CardTitle>
          <CardDescription>{bundleError}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void refreshBundle()}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-12">
      {/* Entry: routine selection first, in an open two-column layout */}
      <section className="grid grid-cols-1 items-start gap-8 border-b border-slate-200 pb-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-12">
        <div className="pt-2">
          <h1 className="max-w-xl text-3xl font-semibold leading-tight tracking-tight text-slate-900">
            Class routines and student services for Northern University Bangladesh
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600">
            Select your department, semester, and section to see your published timetable. The
            same account also gives you faculty contact details, confirmed free rooms, and the
            academic calendar.
          </p>
          {hasStoredSelection && selectedSectionLabel && (
            <p className="mt-4 text-sm text-slate-500">
              Your saved section is{' '}
              <span className="font-semibold text-slate-800">{selectedSectionLabel}</span>. You can
              change it in the selection form.
            </p>
          )}
        </div>
        <RoutineSelectionCard compact />
      </section>

      {!isDeptAvailable && activeDept && (
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-5" role="status">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-900">
            {activeDept.name}
            <Badge variant="warning">Upcoming</Badge>
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-700">
            Verified resources are currently available for the Department of Computer Science and
            Engineering.
          </p>
          <Button className="mt-4" size="sm" onClick={() => setSelectedDepartmentId('cse')}>
            Switch to CSE
          </Button>
        </section>
      )}

      {/* Services as a structured list, not identical icon cards */}
      <section aria-label="NUB Connect services">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Services</h2>
          <Button
            variant="ghost"
            size="sm"
            className="px-0 text-blue-700 hover:bg-transparent"
            onClick={() => setActivePage('explore')}
          >
            Explore all features
          </Button>
        </div>
        <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
          {moduleCards.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.id === 'my-routine' && !firebaseUser) void signIn();
                    else setActivePage(item.id);
                  }}
                  className="flex w-full items-center gap-4 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Icon className="h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">{item.title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-sm font-medium text-blue-700 sm:block">
                    {item.id === 'my-routine' && !firebaseUser ? 'Sign in to create' : item.action}
                  </span>
                </button>
              </li>
            );
          })}
          <li className="flex items-center gap-4 py-4" aria-disabled="true">
            <span className="min-w-0 flex-1 pl-9">
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-700">
                Marketplace, Resources and Services
                <Badge variant="warning">Coming Soon</Badge>
              </span>
              <span className="mt-0.5 block text-sm leading-relaxed text-slate-500">
                Student Marketplace, Study Resources, and Student Services are planned for future
                releases and are not available yet.
              </span>
            </span>
          </li>
        </ul>
      </section>

      {/* Today and upcoming events as plain lists */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Today&apos;s Classes
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {formattedToday}
            {selectedSectionLabel ? `, section ${selectedSectionLabel}` : ''}
          </p>
          {!selectedSectionLabel ? (
            <p className="mt-4 border-t border-slate-200 pt-4 text-sm leading-relaxed text-slate-600">
              Select your section above to see today&apos;s classes. Your selection is remembered
              for your next visit.
            </p>
          ) : todayClasses.length === 0 ? (
            <p className="mt-4 border-t border-slate-200 pt-4 text-sm leading-relaxed text-slate-600">
              No published classes for today. The full routine shows the rest of your week.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
              {todayClasses.slice(0, 4).map((item) => (
                <li key={item.id} className="flex items-start gap-4 py-3.5">
                  <span className="w-28 shrink-0 text-xs font-medium tabular-nums text-slate-600">
                    {item.timeLabel}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                      {item.courseCode}
                      {timings.get(item.id) === 'now' && <Badge variant="success">Now</Badge>}
                      {timings.get(item.id) === 'up-next' && (
                        <Badge variant="warning">Up next</Badge>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-slate-700">
                      {item.courseTitle ?? (item.isLab ? 'Lab session' : 'Lecture')}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      Room {item.roomNumber}
                      {item.facultyInitials ? `, ${item.facultyInitials}` : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 px-0 text-blue-700 hover:bg-transparent"
            onClick={() => setActivePage('routine')}
          >
            Open full timetable
          </Button>
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Upcoming Academic Events
            </h2>
            <Button
              variant="ghost"
              size="sm"
              className="px-0 text-blue-700 hover:bg-transparent"
              onClick={() => setActivePage('calendar')}
            >
              Full calendar
            </Button>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Verified dates for your selected department
          </p>
          {upcomingEvents.length === 0 ? (
            <p className="mt-4 border-t border-slate-200 pt-4 text-sm leading-relaxed text-slate-600">
              No upcoming verified events. Published dates will appear here when available.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
              {upcomingEvents.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-baseline"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">
                      {event.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {EVENT_CATEGORY_LABELS[event.category]}
                      {event.description ? `, ${event.description}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-slate-600">
                    {event.dateDisplay}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
