import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  Compass,
  DoorOpen,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RoutineSelectionCard } from '../components/RoutineSelection';
import { classTimings, todayRoutineDay } from '../components/Timetable';
import { EVENT_CATEGORY_LABELS, eventTiming, getUpcomingEvents } from '../lib/calendar';
import { EventDateBlock, EventTimingBadge } from '../components/EventDate';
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

const TINTS = ['tile-lime','tile-indigo','tile-peach','tile-rose','tile-sky','tile-sand'];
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
  {
    id: 'explore' as const,
    title: 'Explore',
    description: 'Every NUB Connect feature and what is coming next.',
    action: 'Explore',
    icon: Compass,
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

  const hour = today.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = firebaseUser?.displayName?.trim().split(' ')[0];

  if (loadingBundle) {
    return (
      <div className="space-y-8" aria-label="Loading academic information">
        <Skeleton className="h-96 w-full rounded-[2.5rem]" />
        <div className="space-y-3">
          {moduleCards.map((card) => (
            <Skeleton key={card.id} className="h-14 w-full rounded-3xl" />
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
      <section className="pastel-hero relative overflow-hidden rounded-[2.5rem] text-white shadow-lift">
        <div aria-hidden="true" className="hero-lime-glow absolute inset-0" />
        <div className="relative grid grid-cols-1 items-center gap-10 p-6 pb-16 sm:p-10 sm:pb-20 lg:grid-cols-[minmax(0,1fr)_26rem] lg:p-14 lg:pb-24">
          <div>
            <p className="text-sm font-bold text-emerald-300">{formattedToday}</p>
            <h1 className="mt-3 max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              {greeting}{firstName ? `, ${firstName}` : ''}.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-blue-100 sm:text-lg">
              Your NUB class routine, faculty contacts, free rooms, and academic dates for
              Northern University Bangladesh, in one place.
            </p>
            {hasStoredSelection && selectedSectionLabel && (
              <p className="mt-6 inline-flex rounded-full bg-white/10 px-4 py-2 text-sm text-blue-50 ring-1 ring-white/20">
                Saved section <span className="ml-1 font-bold text-white">{selectedSectionLabel}</span>
                <span className="ml-1">Change it in the form.</span>
              </p>
            )}
          </div>
          <RoutineSelectionCard compact />
        </div>
      </section>

      {/* Overlapping quick-action pill */}
      <div className="relative z-10 mx-auto -mt-10 flex max-w-2xl flex-wrap items-center justify-center gap-2 rounded-[2rem] border border-white bg-white p-2 shadow-lift sm:-mt-12 sm:rounded-full">
        <Button size="lg" variant="success" className="flex-1 whitespace-nowrap" onClick={() => document.getElementById('routine-selection')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
          View Routine
        </Button>
        <Button size="lg" variant="secondary" className="flex-1 whitespace-nowrap" onClick={() => setActivePage('rooms')}>
          Find a Free Room
        </Button>
        <Button size="lg" variant="secondary" className="flex-1 whitespace-nowrap" onClick={() => setActivePage('faculty')}>
          Faculty
        </Button>
      </div>

      {!isDeptAvailable && activeDept && (
        <section className="rounded-3xl border border-amber-100 bg-amber-50 p-6 shadow-soft" role="status">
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

      <section id="features" aria-label="NUB Connect features" className="scroll-mt-28">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="section-label">Quick Access</p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Features</h2>
            <p className="mt-2 text-base text-slate-600">Everything students ask for, in one place.</p>
          </div>
          <Button variant="outline" onClick={() => setActivePage('explore')}>Explore all features</Button>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {moduleCards.map((item, i) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'my-routine' && !firebaseUser) void signIn();
                  else setActivePage(item.id);
                }}
                className={`group flex items-center gap-4 rounded-[1.75rem] p-5 text-left shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${TINTS[i % TINTS.length]}`}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-blue-700 shadow-soft">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-extrabold tracking-tight text-slate-900">{item.title}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-slate-600">
                    {item.id === 'my-routine' && !firebaseUser ? 'Sign in to create yours' : item.description}
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-500 transition group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            );
          })}
          <article className="flex items-center gap-4 rounded-[1.75rem] border border-dashed border-slate-300 bg-white/60 p-5" aria-disabled="true">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-soft">
              <CalendarDays className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <h3 className="flex flex-wrap items-center gap-2 text-base font-extrabold tracking-tight text-slate-700">
                Marketplace, Resources, Services <Badge variant="warning">Coming Soon</Badge>
              </h3>
              <p className="mt-0.5 text-sm leading-snug text-slate-500">
                Student Marketplace, Study Resources, and Student Services are planned and not available yet.
              </p>
            </span>
          </article>
        </div>
      </section>

      {/* Today and upcoming events as plain lists */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <p className="section-label">Your Day</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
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
                <li
                  key={item.id}
                  className={`flex items-start gap-4 px-2 py-3.5 ${
                    timings.get(item.id) === 'now'
                      ? 'rounded-2xl bg-emerald-50 ring-1 ring-emerald-200'
                      : timings.get(item.id) === 'up-next'
                        ? 'rounded-2xl bg-amber-50 ring-1 ring-amber-200'
                        : ''
                  }`}
                >
                  <span className="w-28 shrink-0 rounded-xl bg-blue-50 px-2 py-1.5 text-center text-[13px] font-bold tabular-nums text-blue-800">
                    {item.timeLabel}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-base font-extrabold text-slate-900">
                      {item.courseCode}
                      {timings.get(item.id) === 'now' && <Badge variant="success">Now</Badge>}
                      {timings.get(item.id) === 'up-next' && (
                        <Badge variant="warning">Up next</Badge>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-slate-700">
                      {item.courseTitle ?? (item.isLab ? 'Lab session' : 'Lecture')}
                    </span>
                    <span className="mt-0.5 block text-sm text-slate-600">
                      <span className="font-bold text-blue-800">Room {item.roomNumber}</span>
                      {item.facultyInitials ? `, ${item.facultyInitials}` : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Button className="mt-4 px-6" onClick={() => setActivePage('routine')}>
            Open full timetable
          </Button>
        </div>

        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Upcoming Academic Events
            </h2>
            <Button variant="outline" size="sm" onClick={() => setActivePage('calendar')}>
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
            <ul className="mt-4 space-y-3">
              {upcomingEvents.map((event) => {
                const urgent = eventTiming(event, todayIso)?.urgent;
                return (
                  <li
                    key={event.id}
                    className={`flex items-center gap-4 rounded-3xl border p-3.5 ${
                      urgent
                        ? 'border-amber-300 bg-amber-50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <EventDateBlock event={event} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold leading-snug text-slate-900">
                        {event.title}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <Badge variant="default">{EVENT_CATEGORY_LABELS[event.category]}</Badge>
                        <EventTimingBadge event={event} todayIso={todayIso} />
                      </span>
                      <span className="mt-1 block text-[13px] font-semibold text-slate-600">
                        {event.dateDisplay}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
