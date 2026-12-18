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

const TINTS = ['bg-blue-50 text-blue-700','bg-emerald-50 text-emerald-700','bg-amber-50 text-amber-700','bg-rose-50 text-rose-600','bg-indigo-50 text-indigo-600'];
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
      <section className="pastel-hero grid grid-cols-1 items-center gap-10 rounded-[2.5rem] p-6 shadow-soft sm:p-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:p-14">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Northern University Bangladesh</p>
          <h1 className="mt-4 max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Your university, in one place.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
            NUB class routines, faculty contacts, free rooms, and academic dates for Northern University Bangladesh students, without the search.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" variant="success" onClick={() => document.getElementById('routine-selection')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
              View Routine
            </Button>
            <Button size="lg" variant="outline" className="border-slate-300 bg-white shadow-md" onClick={() => setActivePage('faculty')}>
              Explore Faculty
            </Button>
          </div>
          {hasStoredSelection && selectedSectionLabel && (
            <p className="mt-6 text-sm text-slate-600">
              Saved section <span className="font-bold text-slate-900">{selectedSectionLabel}</span>. Change it in the form.
            </p>
          )}
        </div>
        <RoutineSelectionCard compact />
      </section>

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
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">Features</h2>
            <p className="mt-2 text-base text-slate-600">Everything students ask for, in one place.</p>
          </div>
          <Button variant="outline" onClick={() => setActivePage('explore')}>Explore all features</Button>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {moduleCards.map((item, i) => {
            const Icon = item.icon;
            return (
              <article key={item.id} className="flex flex-col rounded-[2rem] border border-slate-100 bg-white p-6 shadow-soft transition duration-200 hover:-translate-y-1 hover:shadow-lift">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${TINTS[i % TINTS.length]}`}>
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">{item.description}</p>
                <Button className="mt-5 self-start px-6" onClick={() => {
                  if (item.id === 'my-routine' && !firebaseUser) void signIn();
                  else setActivePage(item.id);
                }}>
                  {item.id === 'my-routine' && !firebaseUser ? 'Sign in to create' : item.action}
                </Button>
              </article>
            );
          })}
          <article className="flex flex-col rounded-[2rem] border border-dashed border-slate-200 bg-slate-50 p-6" aria-disabled="true">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-soft">
              <CalendarDays className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-5 flex flex-wrap items-center gap-2 text-lg font-bold text-slate-700">
              Marketplace, Resources, Services <Badge variant="warning">Coming Soon</Badge>
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              Student Marketplace, Study Resources, and Student Services are planned and not available yet.
            </p>
          </article>
        </div>
      </section>

      {/* Today and upcoming events as plain lists */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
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
