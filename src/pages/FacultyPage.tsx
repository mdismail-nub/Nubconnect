import { useMemo, useState } from 'react';
import { Building2, Mail, MapPin, Phone, Search, User } from 'lucide-react';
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
  Badge,
  NativeSelect,
  Skeleton,
} from '../components/ui/primitives';

const CONTEXT_LABELS: Record<FacultyPublic['advisorContext'], string> = {
  ID_HOLDER_41: 'Advisor (ID Holder-41)',
  PROGRAM_ID_42: 'Advisor (Program ID 42)',
  ROUTINE_ONLY: 'Class Routine Faculty',
  ADMIN_ADDED: 'Department Faculty',
};

type ContextFilter = 'all' | FacultyPublic['advisorContext'];

function initialsAvatar(fac: FacultyPublic): string {
  const fromName = fac.fullName
    .replace(/^(Md\.|Dr\.|Mr\.|Mrs\.|Ms\.)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  return fromName || fac.initials.slice(0, 2).toUpperCase();
}

function ContactRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value?: string;
}) {
  return (
    <div className="flex items-start gap-2.5 text-sm">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <span className="min-w-0">
        <span className="sr-only">{label}: </span>
        {value ? (
          <span className="break-all font-medium text-slate-800">{value}</span>
        ) : (
          <span className="text-slate-400">Coming Soon</span>
        )}
      </span>
    </div>
  );
}

const CARD_GRADIENTS = [
  'linear-gradient(125deg,#b9d2f2 0%,#f2b879 52%,#e8a7bd 100%)',
  'linear-gradient(125deg,#bfe3cf 0%,#f6d9a8 55%,#f3b8c6 100%)',
  'linear-gradient(125deg,#c7d8f5 0%,#bfe3cf 55%,#f6cfae 100%)',
  'linear-gradient(125deg,#f3c6d3 0%,#f6d9a8 55%,#bcd3f2 100%)',
];

function FacultyCard({
  fac,
  departmentName,
  index,
  onView,
}: {
  fac: FacultyPublic;
  departmentName: string;
  index: number;
  onView: () => void;
}) {
  const email = fac.publicContactVisible ? fac.officialEmail : undefined;
  const phone = fac.publicContactVisible ? fac.publicPhone : undefined;

  return (
    <article
      className="flex flex-col rounded-[2.25rem] p-3 shadow-soft transition duration-200 hover:-translate-y-1 hover:shadow-lift"
      style={{ background: CARD_GRADIENTS[index % CARD_GRADIENTS.length] }}
    >
      <div className="relative mt-12 flex flex-1 flex-col rounded-[1.9rem] rounded-tr-[3.25rem] bg-white px-5 pb-5 shadow-soft">
        {fac.photoUrl ? (
          <img
            src={fac.photoUrl}
            alt={`Photo of ${fac.fullName}`}
            className="absolute -top-10 left-5 h-24 w-24 rounded-full border-4 border-white object-cover shadow-soft"
            loading="lazy"
          />
        ) : (
          <span
            aria-hidden="true"
            className="absolute -top-10 left-5 flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-blue-700 text-2xl font-extrabold text-white shadow-soft"
          >
            {initialsAvatar(fac)}
          </span>
        )}

        <div className="min-h-[3.5rem] pl-28 pt-4">
          <h3 className="text-xl font-bold leading-tight tracking-tight text-slate-900">
            {fac.fullName}
          </h3>
          <p className="mt-0.5 font-mono text-xs font-semibold text-slate-400">{fac.initials}</p>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge variant="default">{fac.designation ?? 'Designation Coming Soon'}</Badge>
          <Badge variant="warning">{departmentName}</Badge>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {CONTEXT_LABELS[fac.advisorContext]}
          {fac.idRange ? `, advising IDs ${fac.idRange}` : ''}
        </p>

        <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
          <ContactRow icon={Mail} label="Email" value={email} />
          <ContactRow icon={Phone} label="Phone" value={phone} />
          <ContactRow
            icon={MapPin}
            label="Desk number"
            value={fac.deskNumber ? `Desk ${fac.deskNumber}` : undefined}
          />
        </div>

        <div className="mt-auto flex items-center gap-2.5 pt-5">
          {phone ? (
            <a
              href={`tel:${phone.replace(/[^+\d]/g, '')}`}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              aria-label={`Call ${fac.fullName}`}
            >
              <Phone className="h-4 w-4" aria-hidden="true" /> Call
            </a>
          ) : (
            <span
              aria-disabled="true"
              title="Public phone number not authorized yet"
              className="inline-flex h-12 flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-full bg-slate-100 px-5 text-sm font-semibold text-slate-400"
            >
              <Phone className="h-4 w-4" aria-hidden="true" /> Coming Soon
            </span>
          )}
          {email ? (
            <a
              href={`mailto:${email}`}
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              aria-label={`Email ${fac.fullName}`}
              title={`Email ${fac.fullName}`}
            >
              <Mail className="h-5 w-5" aria-hidden="true" />
            </a>
          ) : (
            <span
              aria-disabled="true"
              title="Public email not authorized yet"
              className="inline-flex h-12 w-12 shrink-0 cursor-not-allowed items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-300"
            >
              <Mail className="h-5 w-5" aria-hidden="true" />
            </span>
          )}
          <button
            type="button"
            onClick={onView}
            aria-label={`View profile of ${fac.fullName}`}
            title="View profile"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            <User className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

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
  const [contextFilter, setContextFilter] = useState<ContextFilter>('all');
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
    return bundle.schedules
      .filter(
        (s) =>
          s.isPublished &&
          s.verificationStatus === 'verified' &&
          (s.facultyId === selectedFaculty.id ||
            (s.facultyInitials && s.facultyInitials === selectedFaculty.initials)),
      )
      .sort((a, b) => a.dayOfWeek.localeCompare(b.dayOfWeek) || a.slotIndex - b.slotIndex);
  }, [selectedFaculty, bundle]);

  if (loadingBundle) {
    return (
      <div className="space-y-6" aria-label="Loading faculty directory">
        <Skeleton className="h-28 w-full rounded-[2rem]" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-96 w-full rounded-[2.25rem]" />
          ))}
        </div>
      </div>
    );
  }

  if (bundleError) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Unable to load faculty directory</CardTitle>
          <CardDescription>{bundleError}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void refreshBundle()}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  if (activeDept?.status !== 'active') {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Faculty Directory Coming Soon</CardTitle>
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

  const selectedEmail = selectedFaculty?.publicContactVisible
    ? selectedFaculty.officialEmail
    : undefined;
  const selectedPhone = selectedFaculty?.publicContactVisible
    ? selectedFaculty.publicPhone
    : undefined;

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Faculty Directory
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Verified faculty and advisor records for {activeDept.name}. Contact details appear only
          when authorized for public visibility; anything unavailable shows as Coming Soon.
        </p>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 items-end gap-4 p-4 sm:p-5 md:grid-cols-4">
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="faculty-search">Search Faculty</Label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <Input
                id="faculty-search"
                placeholder="Search by name or initials…"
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
                <option key={d.id} value={d.id} disabled={d.status !== 'active'}>
                  {d.code} — {d.shortName}
                  {d.status === 'upcoming' ? ' (Upcoming)' : ''}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="faculty-context">Record Type</Label>
            <NativeSelect
              id="faculty-context"
              value={contextFilter}
              onChange={(e) => setContextFilter(e.target.value as ContextFilter)}
            >
              <option value="all">All Verified Records</option>
              <option value="ID_HOLDER_41">ID Holder-41 Advisors</option>
              <option value="PROGRAM_ID_42">Program ID 42 Advisors</option>
              <option value="ROUTINE_ONLY">Class Routine Faculty</option>
              <option value="ADMIN_ADDED">Department Faculty</option>
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-slate-500">
        <span className="tabular-nums">
          Showing {filteredFaculty.length} verified faculty record
          {filteredFaculty.length === 1 ? '' : 's'}
        </span>
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="font-medium text-blue-700 hover:underline"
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
              No verified faculty matched &ldquo;{searchQuery}&rdquo;. Try a different name or
              routine initials.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredFaculty.map((fac, index) => (
            <FacultyCard
              key={fac.id}
              fac={fac}
              departmentName={activeDept.name}
              index={index}
              onView={() => setSelectedFaculty(fac)}
            />
          ))}
        </div>
      )}

      {/* Faculty detail (preserved timetable + source) */}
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
                  {selectedFaculty.initials}, {CONTEXT_LABELS[selectedFaculty.advisorContext]}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="space-y-2.5 rounded-3xl border border-slate-100 bg-slate-50 p-5">
                  <ContactRow icon={Building2} label="Department" value={activeDept.name} />
                  <div className="text-sm">
                    <span className="text-slate-500">Designation: </span>
                    <span className="font-medium text-slate-900">
                      {selectedFaculty.designation ?? 'Coming Soon'}
                    </span>
                  </div>
                  {selectedFaculty.idRange && (
                    <div className="text-sm">
                      <span className="text-slate-500">Student Advising ID Range: </span>
                      <span className="tabular-nums text-slate-900">{selectedFaculty.idRange}</span>
                    </div>
                  )}
                  <ContactRow icon={Mail} label="Email" value={selectedEmail} />
                  <ContactRow icon={Phone} label="Phone" value={selectedPhone} />
                  <ContactRow
                    icon={MapPin}
                    label="Desk number"
                    value={
                      selectedFaculty.deskNumber ? `Desk ${selectedFaculty.deskNumber}` : undefined
                    }
                  />
                  <div className="flex gap-2 pt-1">
                    {selectedPhone && (
                      <a
                        href={`tel:${selectedPhone.replace(/[^+\d]/g, '')}`}
                        className="inline-flex h-9 items-center gap-2 rounded-full bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-blue-800"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" /> Call
                      </a>
                    )}
                    {selectedEmail && (
                      <a
                        href={`mailto:${selectedEmail}`}
                        className="inline-flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        <Mail className="h-4 w-4" aria-hidden="true" /> Email
                      </a>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Published Timetable Slots ({facultyCourses.length})
                  </h4>
                  {facultyCourses.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No published class slots currently linked to initials{' '}
                      {selectedFaculty.initials}.
                    </p>
                  ) : (
                    <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-100">
                      {facultyCourses.map((c) => (
                        <li
                          key={c.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <span>
                            <span className="font-mono font-semibold text-slate-900">
                              {c.courseCode}
                            </span>{' '}
                            <span className="text-slate-600">Sec {c.sectionLabel}</span>
                          </span>
                          <span className="tabular-nums text-slate-600">
                            {c.dayOfWeek.slice(0, 3)}, {c.timeLabel}, Room {c.roomNumber}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {selectedFaculty.sourceDocument && (
                  <p className="border-t border-slate-100 pt-2 text-xs text-slate-500">
                    Source: {selectedFaculty.sourceDocument}
                    {selectedFaculty.sourcePage ? ` (Page ${selectedFaculty.sourcePage})` : ''}
                  </p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
