import React, { useEffect, useState } from 'react';
import { AlertCircle, BookOpen, CalendarRange, DoorOpen, Home, Loader2, Menu, ShieldCheck, User, Users, X } from 'lucide-react';
import { useApp, type ActivePage } from '../context/AppContext';
import { isSuperAdmin } from '../lib/roles';
import { updateOwnProfile } from '../services/firestoreService';
import { Brand, BrandMark, Wordmark } from './Brand';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
} from './ui/primitives';

type NavItem = { id: ActivePage | 'features'; label: string };
const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'routine', label: 'Routine' },
  { id: 'rooms', label: 'Free Room Finder' },
  { id: 'features', label: 'Features' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'explore', label: 'Explore' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    activePage,
    setActivePage,
    selectedDepartmentId,
    setSelectedDepartmentId,
    bundle,
    firebaseUser,
    userProfile,
    signIn,
    signOutUser,
    authError,
    authSigningIn,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [studentIdDraft, setStudentIdDraft] = useState('');
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Sign-in can be triggered from many pages; always show its error in the dialog.
  useEffect(() => {
    if (authError && !firebaseUser) setProfileOpen(true);
  }, [authError, firebaseUser]);

  const departments = bundle?.departments ?? [];
  const isPrivileged = isSuperAdmin(firebaseUser);

  const openProfileDialog = () => {
    setDisplayNameDraft(userProfile?.displayName ?? firebaseUser?.displayName ?? '');
    setStudentIdDraft(userProfile?.studentId ?? '');
    setProfileFeedback(null);
    setProfileOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!displayNameDraft.trim()) {
      setProfileFeedback({ type: 'err', text: 'Display name is required.' });
      return;
    }
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      await updateOwnProfile(firebaseUser.uid, {
        displayName: displayNameDraft,
        studentId: studentIdDraft,
        departmentId: selectedDepartmentId,
      });
      setProfileFeedback({ type: 'ok', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleNavigate = (page: ActivePage) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFeatures = () => {
    setMobileMenuOpen(false);
    setActivePage('home');
    window.setTimeout(() => {
      document.getElementById('features')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const navButtonClass = (isCurrent: boolean) =>
    `relative inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full px-3.5 py-2 text-sm transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
      isCurrent
        ? 'bg-blue-700 font-bold text-white shadow-md shadow-blue-700/25'
        : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="app-shell min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-3 z-40 px-3 sm:px-5 no-print">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 rounded-full border border-white bg-white/95 py-2 pl-4 pr-2 shadow-lift backdrop-blur sm:pl-5">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="shrink-0 whitespace-nowrap rounded-full px-1 py-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Brand />
          </button>

          {/* Zone 2: 5 Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-0.5"
          >
            {NAV_ITEMS.map((item) => {
              const isCurrent = item.id !== 'features' && activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => (item.id === 'features' ? handleFeatures() : handleNavigate(item.id))}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={navButtonClass(isCurrent)}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {isPrivileged && (
              <Button
                variant={activePage === 'admin' ? 'default' : 'secondary'}
                size="sm"
                className="hidden lg:inline-flex"
                onClick={() => handleNavigate('admin')}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Admin Console</span>
              </Button>
            )}
            {firebaseUser ? (
              <Button
                variant="outline"
                size="sm"
                onClick={openProfileDialog}
                className="hidden sm:inline-flex max-w-[180px]"
              >
                <User className="h-4 w-4 text-blue-700 shrink-0" />
                <span className="truncate">
                  {userProfile?.displayName || firebaseUser.displayName || 'Account'}
                </span>
              </Button>
            ) : (
              <Button
                onClick={() => setProfileOpen(true)}
                className="hidden h-11 px-6 sm:inline-flex"
              >
                Sign In
              </Button>
            )}

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="xl:hidden inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="mx-auto mt-2 max-w-7xl space-y-3 rounded-[2rem] border border-white bg-white p-4 shadow-lift xl:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {NAV_ITEMS.map((item) => {
                const isCurrent = item.id !== 'features' && activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => (item.id === 'features' ? handleFeatures() : handleNavigate(item.id))}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`flex w-full items-center gap-2 rounded-full px-4 py-3 text-left text-sm transition ${
                      isCurrent ? 'bg-blue-700 font-bold text-white' : 'font-medium text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => handleNavigate('my-routine')}
                  className={`w-full text-left px-3 py-2.5 rounded-full px-4 py-3 text-sm font-medium ${
                    activePage === 'my-routine'
                      ? 'bg-blue-700 text-white font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  My Personalized Routine
                </button>
              )}
              {isPrivileged && (
                <button
                  type="button"
                  onClick={() => handleNavigate('admin')}
                  className={`w-full text-left px-3 py-2.5 rounded-full px-4 py-3 text-sm font-medium ${
                    activePage === 'admin'
                      ? 'bg-blue-700 text-white font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Admin Console
                </button>
              )}
            </nav>
            <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
              {firebaseUser ? (
                <Button variant="outline" className="w-full justify-start" onClick={openProfileDialog}>
                  <User className="h-4 w-4 text-blue-700" />
                  <span>{userProfile?.displayName || firebaseUser.email}</span>
                </Button>
              ) : (
                <Button size="lg" className="w-full" onClick={() => setProfileOpen(true)}>
                  Sign In with Google
                </Button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="print-full-width mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pt-10 lg:px-8 xl:pb-14">
        {children}
      </main>


      {/* Mobile bottom pill navigation */}
      <nav aria-label="Quick navigation" className="fixed inset-x-3 bottom-3 z-40 xl:hidden no-print">
        <div className="mx-auto flex max-w-md items-stretch justify-between gap-1 rounded-full border border-white bg-white/95 p-1.5 shadow-lift backdrop-blur">
          {([
            { id: 'home' as ActivePage, label: 'Home', icon: Home },
            { id: 'routine' as ActivePage, label: 'Routine', icon: BookOpen },
            { id: 'faculty' as ActivePage, label: 'Faculty', icon: Users },
            { id: 'rooms' as ActivePage, label: 'Rooms', icon: DoorOpen },
          ]).map((item) => {
            const Icon = item.icon;
            const isCurrent = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-2 text-[11px] font-bold transition ${
                  isCurrent ? 'bg-blue-700 text-white shadow-md shadow-blue-700/25' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => { setMobileMenuOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            aria-label="Open full menu"
            className="flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-2 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            Menu
          </button>
        </div>
      </nav>

      {/* Institutional Footer */}
      <footer className="pastel-band mt-10 rounded-t-[2.5rem] text-white no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <Brand wordmarkClassName="text-xl" light />
            <div className="pt-1 text-sm font-semibold text-white">Northern University Bangladesh</div>
            <p className="max-w-md text-xs leading-relaxed text-blue-100">
              Class routines, faculty contacts, free rooms, and academic dates for Northern University Bangladesh students. The initial release covers the Department of Computer Science and Engineering (CSE).
            </p>
            <p className="text-xs text-blue-200">
              Coming soon: Student Marketplace, Study Resources, and Student Services.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-blue-100">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => (item.id === 'features' ? handleFeatures() : handleNavigate(item.id))}
                className="hover:text-white hover:underline cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* Auth & Profile Modal */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="max-w-md p-6 sm:p-8">
          {!firebaseUser ? (
            <div className="flex flex-col items-center text-center">
              <BrandMark className="h-14 w-14" />
              <Wordmark className="mt-3 text-2xl" />
              <DialogTitle className="mt-4 text-2xl font-extrabold tracking-tight">
                Sign in to NUB Connect
              </DialogTitle>
              <DialogDescription className="mt-2 max-w-sm text-[15px] leading-relaxed">
                One Google account for your personalized routine, room booking requests, and
                routine issue reports.
              </DialogDescription>

              <ul className="mt-5 grid w-full grid-cols-1 gap-2 text-left text-sm font-medium text-slate-700">
                <li className="flex items-center gap-2.5 rounded-2xl bg-blue-50 px-4 py-2.5">
                  <CalendarRange className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                  Build and save your personalized routine
                </li>
                <li className="flex items-center gap-2.5 rounded-2xl bg-emerald-50 px-4 py-2.5">
                  <DoorOpen className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  Request free rooms and track approvals
                </li>
              </ul>

              {authError && (
                <div
                  role="alert"
                  className="mt-5 flex w-full items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-left text-sm font-medium leading-relaxed text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="button"
                disabled={authSigningIn}
                onClick={() => void signIn()}
                className="mt-6 inline-flex h-14 w-full items-center justify-center gap-3 rounded-full border-2 border-slate-300 bg-white px-6 text-base font-bold text-slate-900 shadow-md transition hover:border-blue-700 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 active:scale-[.98] disabled:cursor-wait disabled:opacity-70"
              >
                {authSigningIn ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin text-blue-700" aria-hidden="true" />
                    Signing in…
                  </>
                ) : (
                  <>
                    <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.3-2.1 3.7-5.1 3.7-8.8z" />
                      <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.1-6.8-5l-3.9 3C3.3 21.3 7.3 24 12 24z" />
                      <path fill="#FBBC05" d="M5.2 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.7.4-2.4l-3.9-3C.5 8.2 0 10 0 12s.5 3.8 1.3 5.4l3.9-3z" />
                      <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l3.9 3c.9-2.8 3.6-4.9 6.8-4.9z" />
                    </svg>
                    Continue with Google
                  </>
                )}
              </button>
              <p className="mt-4 text-xs leading-relaxed text-slate-500">
                Routines, faculty, and the academic calendar are open to everyone, no sign-in
                needed.
              </p>
            </div>
          ) : (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3 pr-8">
                  <span
                    aria-hidden="true"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-700 text-lg font-extrabold text-white"
                  >
                    {(userProfile?.displayName || firebaseUser.displayName || firebaseUser.email || 'S')
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <DialogTitle className="truncate text-xl font-extrabold tracking-tight">
                      {userProfile?.displayName || firebaseUser.displayName || 'Your account'}
                    </DialogTitle>
                    <DialogDescription className="truncate">{firebaseUser.email}</DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {authError && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-slate-500">Role</span>
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-800">
                    {(userProfile?.role ?? 'student').replace('_', ' ')}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-display-name">Full Name</Label>
                  <Input
                    id="profile-display-name"
                    value={displayNameDraft}
                    onChange={(e) => setDisplayNameDraft(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-student-id">University ID (Optional)</Label>
                  <Input
                    id="profile-student-id"
                    placeholder="e.g. 41250102674 or 42250202473"
                    value={studentIdDraft}
                    onChange={(e) => setStudentIdDraft(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-dept">Department</Label>
                  <NativeSelect
                    id="profile-dept"
                    value={selectedDepartmentId}
                    onChange={(e) => setSelectedDepartmentId(e.target.value)}
                  >
                    {departments
                      .filter((d) => d.status === 'active')
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} — {d.name}
                        </option>
                      ))}
                  </NativeSelect>
                </div>

                {profileFeedback && (
                  <div
                    role="status"
                    className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
                      profileFeedback.type === 'ok'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-red-200 bg-red-50 text-red-800'
                    }`}
                  >
                    {profileFeedback.text}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setProfileOpen(false);
                      handleNavigate('my-routine');
                    }}
                  >
                    My Routine
                  </Button>
                  {isPrivileged && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => {
                        setProfileOpen(false);
                        handleNavigate('admin');
                      }}
                    >
                      Admin Console
                    </Button>
                  )}
                </div>
                <Button type="submit" size="lg" className="w-full" disabled={savingProfile}>
                  {savingProfile ? 'Saving…' : 'Save Profile'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-red-200 text-red-700 hover:border-red-400 hover:bg-red-50 hover:text-red-800"
                  onClick={async () => {
                    await signOutUser();
                    setProfileOpen(false);
                  }}
                >
                  Sign Out
                </Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
