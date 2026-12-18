import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock3,
  DoorOpen,
  GraduationCap,
  Sparkles,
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
    icon: Sparkles,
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
        <Skeleton className="mx-auto h-80 w-full max-w-3xl rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {moduleCards.map((card) => (
            <Skeleton key={card.id} className="h-44 w-full rounded-2xl" />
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
    <div className="space-y-12 sm:space-y-16">
      {/* Entry experience: routine selection first */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white px-4 py-10 sm:px-8 sm:py-14">
        <img
          src="/nub-campus-landscape.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.14]"
        />
        <div className="relative mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-800">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            Northern University Bangladesh
          </div>
          <h1 className="font-display text-balance text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Your University, One Platform.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-relaxed text-slate-600">
            Class routines, faculty, free rooms, and academic dates — organized for your day.
          </p>
          <div className="mx-auto mt-8 max-w-2xl text-left">
            <RoutineSelectionCard />
          </div>
          {hasStoredSelection && selectedSectionLabel && (
            <p className="mt-4 text-sm text-slate-500">
              Welcome back — your saved section is{' '}
              <span className="font-semibold text-slate-800">{selectedSectionLabel}</span>. Change
              it anytime above.
            </p>
          )}
        </div>
      </section>

      {!isDeptAvailable && activeDept && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6" role="status">
          <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold text-slate-900">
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

      {/* Features */}
      <section aria-label="NUB Connect features" className="space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">One connected campus</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything you need, in one place.
            </h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="self-start text-blue-700 sm:self-auto"
            onClick={() => setActivePage('explore')}
          >
            Explore all features <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {moduleCards.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'my-routine' && !firebaseUser) void signIn();
                  else setActivePage(item.id);
                }}
                className="module-card group flex min-h-44 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left transition-colors hover:border-blue-200 hover:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700">
                  {item.id === 'my-routine' && !firebaseUser ? 'Sign in to create' : item.action}
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </button>
            );
          })}
          <article
            aria-disabled="true"
            className="flex min-h-44 flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
                <Badge variant="warning">Coming Soon</Badge>
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-700">
                Marketplace, Resources & Services
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                Student Marketplace, Study Resources, and Student Services are planned for future
                releases.
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* Today + upcoming */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="flex flex-col overflow-hidden lg:col-span-5">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Your day at a glance</p>
                <CardTitle className="mt-1 text-xl">Today&apos;s Classes</CardTitle>
                <CardDescription className="mt-1">
                  {formattedToday}
                  {selectedSectionLabel ? ` · Section ${selectedSectionLabel}` : ''}
                </CardDescription>
              </div>
              <span className="rounded-xl bg-blue-50 p-3 text-blue-700">
                <Clock3 className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-5">
            {!selectedSectionLabel ? (
              <div className="flex min-h-24 flex-col justify-center">
                <p className="text-sm font-medium text-slate-800">
                  Select your section above to see today&apos;s classes.
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">
                  We will remember your selection for next time.
                </p>
              </div>
            ) : todayClasses.length === 0 ? (
              <div className="flex min-h-24 flex-col justify-center">
                <p className="text-sm font-medium text-slate-800">
                  No published classes for today.
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">
                  Check the full routine for the rest of your week.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {todayClasses.slice(0, 4).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                        timings.get(item.id) === 'now'
                          ? 'bg-emerald-500'
                          : timings.get(item.id) === 'up-next'
                            ? 'bg-amber-500'
                            : 'bg-blue-500'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="flex items-center gap-2 font-mono text-xs font-bold text-slate-900">
                          {item.courseCode}
                          {timings.get(item.id) === 'now' && (
                            <Badge variant="success" className="px-1.5 py-0 text-[10px]">Now</Badge>
                          )}
                          {timings.get(item.id) === 'up-next' && (
                            <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                              Up next
                            </Badge>
                          )}
                        </span>
                        <span className="text-xs font-medium tabular-nums text-slate-600">
                          {item.timeLabel}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-medium text-slate-800">
                        {item.courseTitle ?? (item.isLab ? 'Lab session' : 'Lecture')}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Room {item.roomNumber}
                        {item.facultyInitials ? ` · ${item.facultyInitials}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="mt-4 px-0 text-blue-700 hover:bg-transparent"
              onClick={() => setActivePage('routine')}
            >
              Open full timetable <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </CardContent>
        </Card>

        <Card className="flex flex-col overflow-hidden lg:col-span-7">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Dates worth knowing</p>
                <CardTitle className="mt-1 text-xl">Upcoming Academic Events</CardTitle>
                <CardDescription className="mt-1">
                  Verified dates for your selected department
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => setActivePage('calendar')}>
                Full calendar
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-5">
            {upcomingEvents.length === 0 ? (
              <div className="flex min-h-28 flex-col justify-center">
                <p className="text-sm font-medium text-slate-800">
                  No upcoming verified events found.
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  The academic calendar will show published dates when available.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingEvents.map((event) => (
                  <li
                    key={event.id}
                    className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{event.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {EVENT_CATEGORY_LABELS[event.category]}
                        {event.description ? ` · ${event.description}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium tabular-nums text-slate-700">
                      {event.dateDisplay}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
