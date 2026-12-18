import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { filterFacultyDirectory, toPublicSafeFaculty } from '../lib/faculty';
import type { FacultyPublic } from '../types/academic';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  Skeleton,
} from '../components/ui/primitives';

const CONTEXT_LABELS: Record<FacultyPublic['advisorContext'], string> = {
  ID_HOLDER_41: 'Advisor List — ID Holder-41',
  PROGRAM_ID_42: 'Advisor List — Program ID 42',
  ROUTINE_ONLY: 'Class Routine',
  ADMIN_ADDED: 'Department Faculty',
};

export function FacultyPage() {
  const {
    bundle,
    loadingBundle,
    bundleError,
    refreshBundle,
    selectedDepartmentId,
    setSelectedDepartmentId,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [contextFilter, setContextFilter] = useState<'all' | 'ID_HOLDER_41' | 'PROGRAM_ID_42'>('all');
  const [selectedFaculty, setSelectedFaculty] = useState<FacultyPublic | null>(null);

  const departments = bundle?.departments ?? [];
  const activeDept = departments.find((d) => d.id === selectedDepartmentId);

  const filteredFaculty = useMemo(() => {
    if (!bundle) return [];
    const base = filterFacultyDirectory(bundle.faculty, {
      search: searchQuery,
      departmentId: selectedDepartmentId,
    }).map(toPublicSafeFaculty);

    if (contextFilter === 'all') return base;
    return base.filter((f) => f.advisorContext === contextFilter);
  }, [bundle, searchQuery, selectedDepartmentId, contextFilter]);

  const facultyCourses = useMemo(() => {
    if (!selectedFaculty || !bundle) return [];
    return bundle.schedules.filter(
      (s) =>
        s.isPublished &&
        s.verificationStatus === 'verified' &&
        (s.facultyId === selectedFaculty.id ||
          (s.facultyInitials && s.facultyInitials === selectedFaculty.initials)),
    );
  }, [selectedFaculty, bundle]);

  if (loadingBundle) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (bundleError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Unable to load faculty directory</CardTitle>
          <CardDescription>{bundleError}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void refreshBundle()}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  if (activeDept?.status !== 'active') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Faculty Directory Unavailable</CardTitle>
          <CardDescription>
            {activeDept?.name ?? 'This department'} has not published verified faculty records yet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => setSelectedDepartmentId('cse')}>Switch to CSE</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="page-heading space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Faculty Directory
        </h1>
        <p className="text-sm text-slate-600">
          Verified faculty and advisor records for {activeDept.name}. Personal phone numbers are
          withheld unless explicitly authorized for public contact.
        </p>
      </div>

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="md:col-span-2 space-y-1.5">
            <Label htmlFor="faculty-search">Search by Name or Initials</Label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              />
              <Input
                id="faculty-search"
                placeholder="e.g. Sanjida Akter, SAK, MTR, ADD..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="faculty-dept">Department</Label>
            <NativeSelect
              id="faculty-dept"
              value={selectedDepartmentId}
              onChange={(e) => setSelectedDepartmentId(e.target.value)}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} {d.status === 'upcoming' ? '(Upcoming)' : ''}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="faculty-context">Advisor Context</Label>
            <NativeSelect
              id="faculty-context"
              value={contextFilter}
              onChange={(e) =>
                setContextFilter(e.target.value as 'all' | 'ID_HOLDER_41' | 'PROGRAM_ID_42')
              }
            >
              <option value="all">All Verified Records</option>
              <option value="ID_HOLDER_41">ID Holder-41 Advisors</option>
              <option value="PROGRAM_ID_42">Program ID 42 Advisors</option>
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="tabular-nums">Showing {filteredFaculty.length} verified faculty records</span>
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="text-blue-700 hover:underline font-medium cursor-pointer"
          >
            Clear search
          </button>
        )}
      </div>

      {filteredFaculty.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No matching faculty found</CardTitle>
            <CardDescription>
              No verified faculty matched "{searchQuery}". Try searching by a different name or
              routine acronym.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFaculty.map((fac) => (
            <Card
              key={fac.id}
              className="flex flex-col justify-between rounded-3xl transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start gap-3">
                  <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 font-display text-sm font-bold text-blue-800 ring-1 ring-blue-100">
                    {fac.initials.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <CardTitle className="truncate text-base">{fac.fullName}</CardTitle>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-semibold text-blue-700">{fac.initials}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CONTEXT_LABELS[fac.advisorContext]}</span>
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 text-xs text-slate-600">
                {fac.designation && (
                  <div>
                    <span className="text-slate-500">Designation:</span>{' '}
                    <span className="text-slate-900 font-medium">{fac.designation}</span>
                  </div>
                )}
                {fac.idRange && (
                  <div className="font-mono tabular-nums">
                    <span className="font-sans text-slate-500">Advising ID Range:</span>{' '}
                    {fac.idRange}
                  </div>
                )}
                {fac.publicContactVisible && (fac.officialEmail || fac.publicPhone) ? (
                  <div className="space-y-0.5 text-slate-800">
                    {fac.officialEmail && <div>Email: {fac.officialEmail}</div>}
                    {fac.publicPhone && <div className="font-mono">Phone: {fac.publicPhone}</div>}
                  </div>
                ) : (
                  <div className="text-slate-400">
                    Public contact hidden pending authorization
                  </div>
                )}

                <div className="pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedFaculty(fac)}
                  >
                    View Profile
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Faculty Detail Modal */}
      <Dialog
        open={Boolean(selectedFaculty)}
        onOpenChange={(open) => {
          if (!open) setSelectedFaculty(null);
        }}
      >
        <DialogContent className="max-w-xl">
          {selectedFaculty && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedFaculty.fullName}</DialogTitle>
                <DialogDescription>
                  Initials: {selectedFaculty.initials} · {CONTEXT_LABELS[selectedFaculty.advisorContext]}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div>
                    <span className="text-slate-500">Department:</span>{' '}
                    <span className="font-medium text-slate-900">{activeDept.name}</span>
                  </div>
                  {selectedFaculty.designation && (
                    <div>
                      <span className="text-slate-500">Designation:</span>{' '}
                      <span className="font-medium text-slate-900">
                        {selectedFaculty.designation}
                      </span>
                    </div>
                  )}
                  {selectedFaculty.idRange && (
                    <div>
                      <span className="text-slate-500">Student Advising ID Range:</span>{' '}
                      <span className="font-mono tabular-nums text-slate-900">
                        {selectedFaculty.idRange}
                      </span>
                    </div>
                  )}
                  {selectedFaculty.publicContactVisible && selectedFaculty.officialEmail && (
                    <div>
                      <span className="text-slate-500">Official Email:</span>{' '}
                      <span className="text-slate-900">{selectedFaculty.officialEmail}</span>
                    </div>
                  )}
                  {selectedFaculty.publicContactVisible && selectedFaculty.publicPhone && (
                    <div>
                      <span className="text-slate-500">Authorized Phone:</span>{' '}
                      <span className="font-mono text-slate-900">
                        {selectedFaculty.publicPhone}
                      </span>
                    </div>
                  )}
                  {!selectedFaculty.publicContactVisible && (
                    <div className="text-xs text-slate-500">
                      Contact details are private unless explicitly authorized for publication by an
                      administrator.
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="font-display text-sm font-semibold text-slate-900">
                    Assigned Spring 2027 Timetable Slots ({facultyCourses.length})
                  </h4>
                  {facultyCourses.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No published class slots currently linked to initials {selectedFaculty.initials}.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto border border-slate-200 rounded-lg">
                      {facultyCourses.map((c) => (
                        <li
                          key={c.id}
                          className="px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-mono font-semibold text-slate-900">
                              {c.courseCode}
                            </span>{' '}
                            <span className="text-slate-600">Sec {c.sectionLabel}</span>
                          </div>
                          <div className="font-mono text-slate-600 tabular-nums">
                            {c.dayOfWeek.slice(0, 3)} · {c.timeLabel} · Rm {c.roomNumber}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  Source: {selectedFaculty.sourceDocument ?? 'CSE Registration Package'}
                  {selectedFaculty.sourcePage ? ` (Page ${selectedFaculty.sourcePage})` : ''}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
