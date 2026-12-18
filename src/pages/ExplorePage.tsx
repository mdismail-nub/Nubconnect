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
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Explore NUB Connect
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          The services below cover the information students ask for most often: class schedules,
          faculty contacts, available rooms, and academic dates.
        </p>
      </div>

      <section aria-label="Available features">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, i) => {
            const Icon = feature.icon;
            const tints = ['bg-blue-50 text-blue-700','bg-emerald-50 text-emerald-700','bg-amber-50 text-amber-700','bg-rose-50 text-rose-600','bg-indigo-50 text-indigo-600'];
            return (
              <article key={feature.id} className="flex flex-col rounded-[2rem] border border-slate-100 bg-white p-6 shadow-soft transition duration-200 hover:-translate-y-1 hover:shadow-lift">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tints[i % tints.length]}`}>
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h2 className="mt-5 text-lg font-bold text-slate-900">{feature.title}</h2>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">{feature.description}</p>
                <Button variant="secondary" className="mt-5 self-start" onClick={() => openFeature(feature)}>
                  {feature.needsSignIn && !firebaseUser ? 'Sign in to create' : feature.action}
                </Button>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-label="Coming soon">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Coming Soon</h2>
        <p className="mt-1 text-sm text-slate-500">
          These features are planned for future releases and are not available yet.
        </p>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FUTURE_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.title} className="rounded-[2rem] border border-dashed border-slate-200 bg-slate-50 p-6" aria-disabled="true">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-soft">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 flex flex-wrap items-center gap-2 text-lg font-bold text-slate-700">
                  {feature.title} <Badge variant="warning">Coming Soon</Badge>
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{feature.description}</p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
