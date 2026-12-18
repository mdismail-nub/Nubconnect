import { ArrowRight, BookOpen, Calendar, DoorOpen, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getUpcomingEvents, EVENT_CATEGORY_LABELS } from '../lib/calendar';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from '../components/ui/primitives';

export function HomePage() {
  const {
    setActivePage,
    selectedDepartmentId,
    setSelectedDepartmentId,
    bundle,
    loadingBundle,
    bundleError,
    refreshBundle,
  } = useApp();

  const departments = bundle?.departments ?? [];
  const activeDept = departments.find((d) => d.id === selectedDepartmentId) ?? departments[0];
  const isDeptAvailable = activeDept?.status === 'active';

  const currentSemester =
    bundle?.semesters.find(
      (s) => s.departmentId === selectedDepartmentId && s.isCurrent && s.isPublished,
    ) ?? bundle?.semesters.find((s) => s.isCurrent && s.isPublished);

  // Reference today's date (or start of Spring 2027 cycle if before semester start)
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcomingEvents = bundle
    ? getUpcomingEvents(
        bundle.events.filter((e) => e.departmentId === selectedDepartmentId),
        todayIso,
        6,
      )
    : [];

  const modules = [
    {
      id: 'routine' as const,
      title: 'Class Routine',
      description:
        'Browse Saturday to Thursday weekly timetables or daily chronological schedules filtered by semester and section.',
      icon: BookOpen,
      cta: 'Open Class Routine',
    },
    {
      id: 'faculty' as const,
      title: 'Faculty Directory',
      description:
        'Search verified CSE faculty members and student advisors by full name or routine initials.',
      icon: Users,
      cta: 'Browse Faculty',
    },
    {
      id: 'calendar' as const,
      title: 'Academic Calendar',
      description:
        'Track verified registration dates, examination windows, tuition deadlines, and university holidays.',
      icon: Calendar,
      cta: 'View Calendar',
    },
    {
      id: 'rooms' as const,
      title: 'Free Room Finder',
      description:
        'Check room availability against both the class timetable and confirmed reservations, and submit room requests.',
      icon: DoorOpen,
      cta: 'Find Available Rooms',
    },
  ];

  if (loadingBundle) {
    return (
      <div className="space-y-8">
        <Skeleton className="h-44 w-full rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (bundleError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Unable to load academic data</CardTitle>
          <CardDescription>{bundleError}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void refreshBundle()}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-10">
      {/* Hero / Welcome Section */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 sm:gap-2 text-xs sm:text-sm text-slate-600">
            <span className="font-semibold text-blue-700">Northern University Bangladesh</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>{activeDept ? activeDept.name : 'Department of CSE'}</span>
            {currentSemester && isDeptAvailable && (
              <>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="font-mono tabular-nums text-slate-900 font-medium">
                  {currentSemester.name}
                </span>
              </>
            )}
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
            Your University, One Platform.
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            NUB Connect brings together verified class routines, faculty advisor directories,
            academic calendar milestones, and conflict-checked classroom availability for Northern
            University Bangladesh.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Button onClick={() => setActivePage('routine')}>
              View Class Routine
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={() => setActivePage('rooms')}>
              Free Room Finder
            </Button>
          </div>
        </div>
      </section>

      {/* Unavailable Department Notice */}
      {!isDeptAvailable && activeDept && (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {activeDept.name} is not yet published
          </h2>
          <p className="text-sm text-slate-700 max-w-2xl">
            The initial release of NUB Connect supports only the Department of Computer Science and
            Engineering (CSE). Other departments will be added once verified source packages are
            onboarded.
          </p>
          <Button size="sm" onClick={() => setSelectedDepartmentId('cse')}>
            Switch to Department of CSE
          </Button>
        </section>
      )}

      {/* Quick Access Modules */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-slate-900">Academic Modules</h2>
          {currentSemester && (
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Current Term: {currentSemester.name} · Updated {currentSemester.lastUpdatedDisplay ?? 'Spring 2027'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Card
                key={mod.id}
                className="flex flex-col justify-between transition-colors hover:border-slate-300"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <CardTitle className="text-lg">{mod.title}</CardTitle>
                      <CardDescription className="leading-relaxed">
                        {mod.description}
                      </CardDescription>
                    </div>
                    <div className="h-10 w-10 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0 text-blue-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActivePage(mod.id)}
                  >
                    {mod.cta}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Current Semester & Upcoming Academic Events */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <CardTitle>Upcoming Academic Events</CardTitle>
              <CardDescription>
                Verified schedule dates from the CSE Spring 2027 Academic Calendar
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActivePage('calendar')}>
              Full Calendar
            </Button>
          </CardHeader>
          <CardContent className="pt-4">
            {upcomingEvents.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No upcoming verified events found for the selected department.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium text-slate-900">{ev.title}</div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                        <span>{EVENT_CATEGORY_LABELS[ev.category]}</span>
                        {ev.description && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{ev.description}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="font-mono text-xs font-medium text-slate-700 tabular-nums shrink-0">
                      {ev.dateDisplay}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Current Semester & Department Leadership */}
        <Card>
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle>Semester Overview</CardTitle>
            <CardDescription>Active academic term metadata</CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-4 text-sm">
            {currentSemester && isDeptAvailable ? (
              <>
                <div className="space-y-1">
                  <div className="text-xs text-slate-500">Selected Department</div>
                  <div className="font-medium text-slate-900">{activeDept.name}</div>
                </div>
                <div className="space-y-1">
                  <div className="text-xs text-slate-500">Current Semester</div>
                  <div className="font-medium text-slate-900 font-mono tabular-nums">
                    {currentSemester.name}
                  </div>
                </div>
                {activeDept.headName && (
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500">Head of Department</div>
                    <div className="font-medium text-slate-900">{activeDept.headName}</div>
                  </div>
                )}
                {activeDept.coordinatorName && (
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500">Department Coordinator</div>
                    <div className="font-medium text-slate-900">{activeDept.coordinatorName}</div>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                  Note: Class commencement date verification is pending administrative confirmation
                  between ID Holder-41 and Program ID 42 booklets.
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-600">
                Select Department of CSE to view active semester records.
              </p>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
