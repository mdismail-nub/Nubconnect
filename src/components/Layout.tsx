import React, { useState } from 'react';
import { Menu, ShieldCheck, User, X } from 'lucide-react';
import { useApp, type ActivePage } from '../context/AppContext';
import { updateOwnProfile } from '../services/firestoreService';
import { Brand, Wordmark } from './Brand';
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
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [studentIdDraft, setStudentIdDraft] = useState('');
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const departments = bundle?.departments ?? [];
  const isPrivileged = userProfile?.role === 'admin' || userProfile?.role === 'room_manager';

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
        ? 'bg-emerald-100 font-semibold text-emerald-900'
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
                  {isCurrent && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {isPrivileged && (
              <Button
                variant={activePage === 'admin' ? 'default' : 'outline'}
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
                size="sm"
                onClick={() => setProfileOpen(true)}
                className="hidden sm:inline-flex"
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
                      isCurrent ? 'bg-emerald-100 font-semibold text-emerald-900' : 'font-medium text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {isCurrent && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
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
                      ? 'bg-emerald-100 text-emerald-900 font-semibold'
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
                      ? 'bg-emerald-100 text-emerald-900 font-semibold'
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
                <Button className="w-full" onClick={() => setProfileOpen(true)}>
                  Sign In with Google
                </Button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="print-full-width mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {children}
      </main>

      {/* Institutional Footer */}
      <footer className="pastel-band mt-10 no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <Brand wordmarkClassName="text-xl" />
            <div className="pt-1 text-sm font-semibold text-slate-900">Northern University Bangladesh</div>
            <p className="text-xs text-slate-600">
              Class routines, faculty contacts, free rooms, and academic dates for Northern University Bangladesh students. The initial release covers the Department of Computer Science and Engineering (CSE).
            </p>
            <p className="text-xs text-slate-500">
              Coming soon: Student Marketplace, Study Resources, and Student Services.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => (item.id === 'features' ? handleFeatures() : handleNavigate(item.id))}
                className="hover:text-slate-900 hover:underline cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* Auth & Profile Modal */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent>
          <DialogHeader>
            <Wordmark className="mb-2 text-xl" />
            <DialogTitle>
              {firebaseUser ? 'Account & Profile' : 'Sign in to NUB Connect'}
            </DialogTitle>
            <DialogDescription>
              {firebaseUser
                ? 'Manage your student profile details and access your university permissions.'
                : 'Sign in with Google to submit room booking requests, track approvals, or report routine issues.'}
            </DialogDescription>
          </DialogHeader>

          {authError && (
            <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {authError}
            </div>
          )}

          {!firebaseUser ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Public academic schedules, faculty directory, and the academic calendar remain accessible without signing in.
              </p>
              <Button
                className="w-full"
                onClick={async () => {
                  await signIn();
                }}
              >
                Continue with Google
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                <div>
                  <span className="font-medium text-slate-900">Email:</span> {firebaseUser.email}
                </div>
                <div>
                  <span className="font-medium text-slate-900">Role:</span>{' '}
                  <span className="font-mono uppercase">{userProfile?.role ?? 'student'}</span>
                </div>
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
                  className={`rounded-2xl border px-3 py-2 text-sm ${
                    profileFeedback.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {profileFeedback.text}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    await signOutUser();
                    setProfileOpen(false);
                  }}
                >
                  Sign Out
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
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
                      onClick={() => {
                        setProfileOpen(false);
                        handleNavigate('admin');
                      }}
                    >
                      Open Admin Console
                    </Button>
                  )}
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? 'Saving...' : 'Save Profile'}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
