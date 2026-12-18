import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { parseSectionLabel, semesterOrdinal } from '../lib/personalRoutine';
import { sortSectionLabels } from '../lib/routine';
import { Badge, Button, Label, NativeSelect } from './ui/primitives';

/** Published section labels for a department + academic term. */
export function publishedSectionLabels(
  bundle: ReturnType<typeof useApp>['bundle'],
  departmentId: string,
  termId: string,
): string[] {
  if (!bundle || !termId) return [];
  const fromSections = bundle.sections
    .filter((s) => s.departmentId === departmentId && s.semesterId === termId && s.isPublished)
    .map((s) => s.label);
  if (fromSections.length > 0) return sortSectionLabels([...new Set(fromSections)]);
  const fromSchedules = bundle.schedules
    .filter(
      (s) =>
        s.departmentId === departmentId &&
        s.semesterId === termId &&
        s.isPublished &&
        s.verificationStatus === 'verified',
    )
    .map((s) => s.sectionLabel);
  return sortSectionLabels([...new Set(fromSchedules)]);
}

/**
 * Routine-selection entry: Department → Semester → Section.
 * Section labels encode the study semester (6B = semester 6, section B), so
 * the semester step filters sections and prevents picking the wrong one.
 */
export function RoutineSelectionCard({ compact = false }: { compact?: boolean }) {
  const {
    bundle,
    selectedDepartmentId,
    selectedSemesterId,
    selectedSectionLabel,
    hasStoredSelection,
    saveRoutineSelection,
    setActivePage,
  } = useApp();

  const departments = bundle?.departments ?? [];
  const [departmentId, setDepartmentId] = useState(selectedDepartmentId);
  const department = departments.find((d) => d.id === departmentId) ?? departments[0];
  const isActiveDept = department?.status === 'active';

  const terms = useMemo(
    () =>
      (bundle?.semesters ?? []).filter(
        (s) => s.departmentId === department?.id && s.isPublished,
      ),
    [bundle, department?.id],
  );
  const [termId, setTermId] = useState(selectedSemesterId);
  const term =
    terms.find((t) => t.id === termId) ?? terms.find((t) => t.isCurrent) ?? terms[0];

  const allSections = useMemo(
    () => publishedSectionLabels(bundle, department?.id ?? '', term?.id ?? ''),
    [bundle, department?.id, term?.id],
  );

  const levels = useMemo(() => {
    const set = new Set<number>();
    for (const label of allSections) {
      const parsed = parseSectionLabel(label);
      if (parsed) set.add(parsed.semester);
    }
    return [...set].sort((a, b) => a - b);
  }, [allSections]);

  const initialLevel = parseSectionLabel(selectedSectionLabel)?.semester;
  const [level, setLevel] = useState<number | ''>(initialLevel ?? '');
  const effectiveLevel: number | '' =
    level !== '' && levels.includes(level) ? level : (levels[0] ?? '');

  const sectionsForLevel = useMemo(
    () =>
      typeof effectiveLevel !== 'number'
        ? allSections
        : allSections.filter((label) => parseSectionLabel(label)?.semester === effectiveLevel),
    [allSections, effectiveLevel],
  );

  const [sectionLabel, setSectionLabel] = useState(selectedSectionLabel);
  const effectiveSection = sectionsForLevel.includes(sectionLabel)
    ? sectionLabel
    : (sectionsForLevel[0] ?? '');

  const hasRoutine = isActiveDept && term?.routinePublished && effectiveSection !== '';

  const handleContinue = () => {
    if (!department || !term || !effectiveSection) return;
    saveRoutineSelection({
      departmentId: department.id,
      semesterId: term.id,
      sectionLabel: effectiveSection,
    });
    setActivePage('routine');
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_30px_rgba(23,32,51,0.08)] sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <CalendarDays className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
            Find Your Class Routine
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Select your department and section to view your class schedule.
          </p>
        </div>
      </div>

      <div className={`mt-6 grid grid-cols-1 gap-4 ${compact ? '' : 'sm:grid-cols-3'}`}>
        <div className="space-y-1.5">
          <Label htmlFor="entry-department">Department</Label>
          <NativeSelect
            id="entry-department"
            value={department?.id ?? ''}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id} disabled={dept.status !== 'active'}>
                {dept.code} — {dept.shortName}
                {dept.status === 'upcoming' ? ' (Upcoming)' : ''}
              </option>
            ))}
          </NativeSelect>
          {departments.some((d) => d.status === 'upcoming') && (
            <p className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs text-slate-500">
              {departments
                .filter((d) => d.status === 'upcoming')
                .map((d) => (
                  <span key={d.id} className="inline-flex items-center gap-1">
                    {d.code}
                    <Badge variant="warning" className="px-1.5 py-0 text-[10px]">Upcoming</Badge>
                  </span>
                ))}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="entry-semester">Semester</Label>
          <NativeSelect
            id="entry-semester"
            value={typeof effectiveLevel === 'number' ? String(effectiveLevel) : ''}
            onChange={(e) => setLevel(e.target.value ? Number(e.target.value) : '')}
            disabled={levels.length === 0}
          >
            {levels.length === 0 && <option value="">No published routine</option>}
            {levels.map((lvl) => (
              <option key={lvl} value={lvl}>
                {semesterOrdinal(lvl)} Semester
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="entry-section">Section</Label>
          <NativeSelect
            id="entry-section"
            value={effectiveSection}
            onChange={(e) => setSectionLabel(e.target.value)}
            disabled={sectionsForLevel.length === 0}
          >
            {sectionsForLevel.length === 0 && <option value="">No sections published</option>}
            {sectionsForLevel.map((label) => (
              <option key={label} value={label}>
                Section {label}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {terms.length > 1 && (
        <div className="mt-4 max-w-xs space-y-1.5">
          <Label htmlFor="entry-term">Academic Term</Label>
          <NativeSelect
            id="entry-term"
            value={term?.id ?? ''}
            onChange={(e) => setTermId(e.target.value)}
          >
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}

      {!hasRoutine ? (
        <p role="status" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
          {!isActiveDept
            ? `${department?.name ?? 'This department'} is upcoming on NUB Connect. Its routine will appear here once published.`
            : term && !term.routinePublished
              ? `The ${term.name} routine is not published yet. Please check back after administrators publish it.`
              : 'No published routine is available for this selection yet.'}
        </p>
      ) : (
        <p className="mt-5 text-sm text-slate-500">
          {department?.name} · {term?.name}
          {term?.lastUpdatedDisplay ? ` · Last updated ${term.lastUpdatedDisplay}` : ''}
          {hasStoredSelection && selectedSectionLabel === effectiveSection
            ? ' · Your saved selection'
            : ''}
        </p>
      )}

      <Button
        size="lg"
        className="mt-5 w-full sm:w-auto"
        onClick={handleContinue}
        disabled={!hasRoutine}
      >
        View My Routine <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
