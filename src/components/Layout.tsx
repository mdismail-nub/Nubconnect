import React, { useState } from 'react';
import { Menu, ShieldCheck, User, X } from 'lucide-react';
import { useApp, type ActivePage } from '../context/AppContext';
import { updateOwnProfile } from '../services/firestoreService';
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

const NAV_ITEMS: Array<{ id: ActivePage; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'routine', label: 'Class Routine' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'calendar', label: 'Academic Calendar' },
  { id: 'rooms', label: 'Free Room Finder' },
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
  const activeDept = departments.find((d) => d.id === selectedDepartmentId) ?? departments[0];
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

  return (
    <div className="app-shell min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-slate-50/90 backdrop-blur-md no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-[4.5rem] flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-md px-1 py-1 cursor-pointer"
          >
            <svg
              aria-hidden="true"
              className="h-7 w-7 text-blue-700 shrink-0"
              viewBox="0 0 28 28"
              fill="none"
            >
              <rect x="2" y="2" width="24" height="24" rx="6" className="fill-blue-700" />
              <path
                d="M8 20V8h2.6l5.8 7.8V8H19v12h-2.5l-5.9-7.9V20H8z"
                className="fill-white"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              NUB Connect
            </span>
          </button>

          {/* Zone 2: 5 Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-1 rounded-full bg-slate-50 p-1 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isCurrent = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 rounded-full px-3 py-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                    isCurrent
                      ? 'bg-white text-blue-800 font-semibold shadow-sm'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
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
                Get Started
              </Button>
            )}

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="xl:hidden inline-flex items-center justify-center h-10 w-10 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {NAV_ITEMS.map((item) => {
                const isCurrent = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isCurrent
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              {isPrivileged && (
                <button
                  type="button"
                  onClick={() => handleNavigate('admin')}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                    activePage === 'admin'
                      ? 'bg-blue-50 text-blue-700 font-semibold'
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

      {/* Workspace Department & Role Context Sub-Bar */}
      <div className="border-b border-slate-200/70 bg-white/60 no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-600">
            <span className="font-medium text-slate-900">Northern University Bangladesh</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <label htmlFor="global-dept-select" className="sr-only">
              Select department
            </label>
            <select
              id="global-dept-select"
              value={selectedDepartmentId}
              onChange={(e) => setSelectedDepartmentId(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs sm:text-sm font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.code} — {dept.status === 'active' ? dept.name : `${dept.shortName} (Upcoming)`}
                </option>
              ))}
            </select>
            {activeDept && activeDept.status === 'upcoming' && (
              <span className="text-amber-700 font-medium">
                Upcoming release — only CSE is currently available
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {isPrivileged && (
              <Button
                variant={activePage === 'admin' ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleNavigate('admin')}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Admin Console</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 print-full-width">
        {children}
      </main>

      {/* Institutional Footer */}
      <footer className="mt-6 border-t border-slate-200/80 bg-white no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-display text-sm font-bold text-slate-900">
              NUB Connect · Northern University Bangladesh
            </div>
            <p className="text-xs text-slate-600">
              Your University, One Platform. Initial release for the Department of Computer Science and Engineering (CSE).
            </p>
            <p className="text-xs text-slate-500">
              Planned roadmap: Study Resources · Student Marketplace · CGPA Calculator · Announcements
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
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
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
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
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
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
                  className={`rounded-lg border px-3 py-2 text-sm ${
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
