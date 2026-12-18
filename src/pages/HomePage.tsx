import { ArrowRight, BookOpen, Calendar, Clock3, DoorOpen, GraduationCap, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EVENT_CATEGORY_LABELS, getUpcomingEvents } from '../lib/calendar';
import { filterSchedules, getDailyRoutineChronological, sortSectionLabels } from '../lib/routine';
import type { DayOfWeek } from '../types/academic';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from '../components/ui/primitives';

const WEEKDAY_BY_INDEX: Record<number, DayOfWeek | null> = {
  0: 'SUNDAY',
  1: 'MONDAY',
  2: 'TUESDAY',
  3: 'WEDNESDAY',
  4: 'THURSDAY',
  5: null,
  6: 'SATURDAY',
};

const moduleCards = [
  {
    id: 'routine' as const,
    title: 'Class Routine',
    description: 'Your published weekly timetable, organized by semester and section.',
    action: 'View routine',
    icon: BookOpen,
    tone: 'tint-blue',
  },
  {
    id: 'faculty' as const,
    title: 'Faculty Directory',
    description: 'Find verified faculty profiles and academic advisors.',
    action: 'Meet the faculty',
    icon: Users,
    tone: 'tint-lilac',
  },
  {
    id: 'calendar' as const,
    title: 'Academic Calendar',
    description: 'Keep registration, exams, deadlines, and holidays in view.',
    action: 'Explore dates',
    icon: Calendar,
    tone: 'tint-mint',
  },
  {
    id: 'rooms' as const,
    title: 'Free Room Finder',
    description: 'Check confirmed room availability before you make a request.',
    action: 'Find a room',
    icon: DoorOpen,
    tone: 'tint-sand',
  },
];

export function HomePage() {
  const {
    setActivePage,
    selectedDepartmentId,
    setSelectedDepartmentId,
    selectedSemesterId,
    bundle,
    loadingBundle,
    bundleError,
    refreshBundle,
  } = useApp();

  const departments = bundle?.departments ?? [];
  const activeDept = departments.find((department) => department.id === selectedDepartmentId) ?? departments[0];
  const isDeptAvailable = activeDept?.status === 'active';
  const currentSemester = bundle?.semesters.find(
    (semester) => semester.id === selectedSemesterId && semester.isPublished,
  ) ?? bundle?.semesters.find(
    (semester) => semester.departmentId === selectedDepartmentId && semester.isCurrent && semester.isPublished,
  );
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const todayKey = WEEKDAY_BY_INDEX[today.getDay()];
  const publishedSections = bundle?.sections
    .filter((section) => section.departmentId === selectedDepartmentId && section.semesterId === currentSemester?.id && section.isPublished)
    .map((section) => section.label) ?? [];
  const sections = sortSectionLabels(publishedSections.length ? publishedSections : Array.from(new Set(
    (bundle?.schedules ?? [])
      .filter((schedule) => schedule.departmentId === selectedDepartmentId && schedule.semesterId === currentSemester?.id)
      .map((schedule) => schedule.sectionLabel),
  )));
  const homeSchedules = currentSemester && sections[0]
    ? filterSchedules(bundle?.schedules ?? [], {
        departmentId: selectedDepartmentId,
        semesterId: currentSemester.id,
        sectionLabel: sections[0],
      })
    : [];
  const todayClasses = todayKey ? getDailyRoutineChronological(homeSchedules, todayKey) : [];
  const upcomingEvents = bundle
    ? getUpcomingEvents(
        bundle.events.filter((event) => event.departmentId === selectedDepartmentId),
        todayIso,
        4,
      )
    : [];
  const formattedToday = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(today);

  if (loadingBundle) {
    return (
      <div className="space-y-8" aria-label="Loading academic information">
        <Skeleton className="h-72 w-full rounded-[2rem]" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {moduleCards.map((card) => <Skeleton key={card.id} className="h-48 w-full rounded-3xl" />)}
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
        <CardContent><Button onClick={() => void refreshBundle()}>Try again</Button></CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-10 sm:space-y-14">
      <section className="home-hero relative isolate flex min-h-[32rem] flex-col items-center justify-start overflow-hidden rounded-[2rem] px-6 pb-8 pt-9 sm:px-10 sm:pt-12 lg:min-h-[37rem] lg:px-16">
        <img src="/nub-campus-landscape.png" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
        <div className="home-hero-wash absolute inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/75 px-3.5 py-1.5 text-xs font-semibold text-blue-800 shadow-sm">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            Northern University Bangladesh
          </div>
          <h1 className="font-display text-balance text-4xl font-bold tracking-[-0.045em] text-slate-950 sm:text-5xl lg:text-6xl">
            Your University,<br className="hidden sm:block" /> One Platform.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-slate-600 sm:text-lg">
            Your academic day, a little more organized. Find verified class schedules, faculty information, upcoming university dates, and confirmed study spaces—all in one place.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button size="lg" onClick={() => document.getElementById('academic-tools')?.scrollIntoView({ behavior: 'smooth' })}>
              Explore Features <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button size="lg" variant="outline" onClick={() => setActivePage('routine')}>
              <BookOpen className="h-4 w-4" aria-hidden="true" /> View Class Routine
            </Button>
          </div>
          <div className="mt-8 inline-flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl border border-white/70 bg-white/85 px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-sm">
            <span>{activeDept?.name ?? 'Department of CSE'}</span>
            {currentSemester && <span>{currentSemester.name}</span>}
            {currentSemester?.lastUpdatedDisplay && <span>Updated {currentSemester.lastUpdatedDisplay}</span>}
          </div>
        </div>
      </section>

      {!isDeptAvailable && activeDept && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6" role="status">
          <h2 className="font-display text-lg font-semibold text-slate-900">{activeDept.name} is coming soon</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-700">
            Verified resources are currently available for the Department of Computer Science and Engineering.
          </p>
          <Button className="mt-4" size="sm" onClick={() => setSelectedDepartmentId('cse')}>Switch to CSE</Button>
        </section>
      )}

      <section id="academic-tools" className="scroll-mt-24 space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">One connected campus</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Everything you need, in one place.</h2>
          </div>
          <p className="text-sm text-slate-500">Reliable academic tools, built around your day.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
          {moduleCards.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`module-card ${item.tone} group flex min-h-52 flex-col justify-between rounded-3xl border border-slate-200/80 p-5 text-left transition duration-200 hover:-translate-y-1 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 sm:p-6 ${item.id === 'routine' ? 'lg:col-span-7 lg:min-h-64' : item.id === 'faculty' ? 'lg:col-span-5 lg:min-h-64' : item.id === 'calendar' ? 'lg:col-span-5' : 'lg:col-span-7'}`}
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/80 text-blue-800 shadow-sm">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-800">
                  {item.action}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="tint-blue flex flex-col overflow-hidden rounded-3xl border-blue-100 lg:col-span-5">
          <CardHeader className="border-b border-blue-100/80 pb-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Your day at a glance</p>
                <CardTitle className="mt-1 text-xl">Today&apos;s Classes</CardTitle>
                <CardDescription className="mt-1">{formattedToday}{sections[0] ? ` · Section ${sections[0]}` : ''}</CardDescription>
              </div>
              <div className="rounded-2xl bg-white/80 p-3 text-blue-800"><Clock3 className="h-5 w-5" aria-hidden="true" /></div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-5">
            {todayClasses.length === 0 ? (
              <div className="flex min-h-24 flex-col justify-center">
                <p className="text-sm font-medium text-slate-800">No published classes for today.</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">Check the full routine for the rest of your week.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {todayClasses.slice(0, 4).map((item) => (
                  <li key={item.id} className="flex items-start gap-3 rounded-2xl border border-white/80 bg-white/75 p-3.5">
                    <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-700" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="font-mono text-xs font-semibold text-slate-900">{item.courseCode}</span>
                        <span className="text-xs font-medium text-slate-600">{item.timeLabel}</span>
                      </div>
                      <p className="mt-1 truncate text-sm font-medium text-slate-800">{item.courseTitle ?? (item.isLab ? 'Lab session' : 'Lecture')}</p>
                      <p className="mt-1 text-xs text-slate-500">Room {item.roomNumber}{item.facultyInitials ? ` · ${item.facultyInitials}` : ''}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="ghost" size="sm" className="mt-4 px-0 text-blue-800 hover:bg-transparent" onClick={() => setActivePage('routine')}>
              Open full timetable <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </CardContent>
        </Card>

        <Card className="flex flex-col overflow-hidden rounded-3xl lg:col-span-7">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Dates worth knowing</p>
                <CardTitle className="mt-1 text-xl">Upcoming Academic Events</CardTitle>
                <CardDescription className="mt-1">Verified dates for your selected department</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => setActivePage('calendar')}>Full calendar</Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-5">
            {upcomingEvents.length === 0 ? (
              <div className="flex min-h-28 flex-col justify-center text-center sm:text-left">
                <p className="text-sm font-medium text-slate-800">No upcoming verified events found.</p>
                <p className="mt-1 text-sm text-slate-500">The academic calendar will show published dates when available.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingEvents.map((event) => (
                  <li key={event.id} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{event.title}</p>
                      <p className="mt-1 text-xs text-slate-500">{EVENT_CATEGORY_LABELS[event.category]}{event.description ? ` · ${event.description}` : ''}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 font-mono text-xs font-medium text-slate-700">{event.dateDisplay}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="flex flex-col items-start justify-between gap-5 rounded-3xl bg-slate-900 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-200">Plan your next study session</p>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight">Find a room that fits your work.</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">Search confirmed campus room availability and send a request for manager approval.</p>
        </div>
        <Button variant="secondary" size="lg" onClick={() => setActivePage('rooms')}>
          <DoorOpen className="h-4 w-4" aria-hidden="true" /> Find a free room <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </section>
    </div>
  );
}
