import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  DoorOpen,
  ShoppingBag,
  Sparkles,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useApp, type ActivePage } from '../context/AppContext';
import { Badge, Button } from '../components/ui/primitives';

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
    icon: Sparkles,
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
    description: 'Everyday student services, simplified.',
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
        <p className="eyebrow">Northern University Bangladesh</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Explore NUB Connect
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Everything a student needs for the academic day — routines, faculty, rooms, and dates —
          in one place.
        </p>
      </div>

      <section aria-label="Available features">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.id}
                className="module-card flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
                    {feature.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-5 self-start px-0 text-blue-700 hover:bg-transparent hover:text-blue-800"
                  onClick={() => openFeature(feature)}
                >
                  {feature.needsSignIn && !firebaseUser ? 'Sign in to create' : feature.action}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-label="Coming soon">
        <h2 className="font-display text-xl font-bold text-slate-900">Coming Soon</h2>
        <p className="mt-1 text-sm text-slate-500">
          Planned for future releases — not available yet.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FUTURE_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                aria-disabled="true"
                className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <Badge variant="warning">Coming Soon</Badge>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-slate-700">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
