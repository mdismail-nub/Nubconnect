/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';
import { AcademicCalendarPage } from './pages/AcademicCalendarPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ClassRoutinePage } from './pages/ClassRoutinePage';
import { FacultyPage } from './pages/FacultyPage';
import { FreeRoomFinderPage } from './pages/FreeRoomFinderPage';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { PersonalRoutinePage } from './pages/PersonalRoutinePage';

function PageRouter() {
  const { activePage } = useApp();

  switch (activePage) {
    case 'home':
      return <HomePage />;
    case 'routine':
      return <ClassRoutinePage />;
    case 'faculty':
      return <FacultyPage />;
    case 'calendar':
      return <AcademicCalendarPage />;
    case 'rooms':
      return <FreeRoomFinderPage />;
    case 'explore':
      return <ExplorePage />;
    case 'my-routine':
      return <PersonalRoutinePage />;
    case 'admin':
      return <AdminDashboardPage />;
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Layout>
          <PageRouter />
        </Layout>
      </AppProvider>
    </ErrorBoundary>
  );
}
