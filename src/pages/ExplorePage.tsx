import {
  BookOpen,
  CalendarDays,
  DoorOpen,
  ShoppingBag,
  CalendarRange,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useApp, type ActivePage } from '../context/AppContext';
import { Badge } from '../components/ui/primitives';

interface Feature {
  id: ActivePage;
  title: string;
  description: string;
  action: string;
  icon: LucideIcon;
  needsSignIn?: boolean;
}

const FEATURES: Feature[] = [
  {
    id: 'routine',
    title: 'Class Routine',
    description: "Find your department's published class schedule.",
    action: 'View routine',
    icon: BookOpen,
  },
  {
    id: 'my-routine',
    title: 'Personalized Routine',
    description: 'Create a timetable based on the courses you actually take.',
    action: 'Create my routine',
    icon: CalendarRange,
    needsSignIn: true,
  },
  {
    id: 'faculty',
    title: 'Faculty Directory',
    description: 'Find faculty information and verified contact details.',
    action: 'Browse faculty',
    icon: Users,
  },
  {
    id: 'rooms',
    title: 'Free Room Finder',
    description: 'Find confirmed available classrooms and study spaces.',
    action: 'Find a room',
    icon: DoorOpen,
  },
  {
    id: 'calendar',
    title: 'Academic Calendar',
    description: 'Stay updated with important academic dates.',
    action: 'View calendar',
    icon: CalendarDays,
  },
];

const FUTURE_FEATURES: Array<{ title: string; description: string; icon: LucideIcon }> = [
  {
    title: 'Student Marketplace',
    description: 'Buy and sell books and essentials within the university.',
    icon: ShoppingBag,
  },
  {
    title: 'Study Resources',
    description: 'Notes, slides, and previous questions in one place.',
    icon: BookOpen,
  },
  {
    title: 'Student Services',
    description: 'Administrative and everyday services for students.',
    icon: Wrench,
  },
];

export function ExplorePage() {
  const { setActivePage, firebaseUser, signIn } = useApp();

  const openFeature = (feature: Feature) => {
    if (feature.needsSignIn && !firebaseUser) {
      void signIn();
      return;
    }
    setActivePage(feature.id);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="space-y-10">
      <div className="page-heading">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Explore NUB Connect
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          The services below cover the information students ask for most often: class schedules,
          faculty contacts, available rooms, and academic dates.
        </p>
      </div>

      <section aria-label="Available features">
        <ul className="divide-y divide-slate-200 border-y border-slate-200">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <li key={feature.id}>
                <button
                  type="button"
                  onClick={() => openFeature(feature)}
                  className="flex w-full items-center gap-4 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Icon className="h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">
                      {feature.title}
                    </span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">
                      {feature.description}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-sm font-medium text-blue-700 sm:block">
                    {feature.needsSignIn && !firebaseUser ? 'Sign in to create' : feature.action}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-label="Coming soon">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Coming Soon</h2>
        <p className="mt-1 text-sm text-slate-500">
          These features are planned for future releases and are not available yet.
        </p>
        <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
          {FUTURE_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <li key={feature.title} className="flex items-center gap-4 py-4" aria-disabled="true">
                <Icon className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-700">
                    {feature.title}
                    <Badge variant="warning">Coming Soon</Badge>
                  </span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-500">
                    {feature.description}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
