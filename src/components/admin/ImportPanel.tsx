import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  UploadCloud,
} from 'lucide-react';
import {
  parseImportFile,
  previewCounts,
  type ImportKind,
  type ImportPreview,
} from '../../lib/importParser';
import { applyImport, type ImportApplyResult, type PublicAcademicBundle } from '../../services/firestoreService';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/primitives';

interface SlotState {
  file: File | null;
  preview: ImportPreview | null;
  parsing: boolean;
  error: string | null;
  dragOver: boolean;
}

const emptySlot: SlotState = { file: null, preview: null, parsing: false, error: null, dragOver: false };

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ImportPanelProps {
  firebaseUser: { uid: string; email: string | null };
  bundle: PublicAcademicBundle | null;
  selectedDepartmentId: string;
  selectedSemesterId: string;
  onImported: () => Promise<void>;
  onReviewFlagged: () => void;
}

/**
 * Admin-only upload & auto-import. The admin only uploads the routine and/or
 * registration-package file; parsing, merging, and publishing happen here.
 * Nothing is written until the admin reviews the preview and clicks Import.
 */
export function ImportPanel({
  firebaseUser,
  bundle,
  selectedDepartmentId,
  selectedSemesterId,
  onImported,
  onReviewFlagged,
}: ImportPanelProps) {
  const [slots, setSlots] = useState<Record<ImportKind, SlotState>>({
    routine: emptySlot,
    registration: emptySlot,
  });
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<Array<{ fileName: string; result: ImportApplyResult }>>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const inputRefs = useRef<Record<ImportKind, HTMLInputElement | null>>({ routine: null, registration: null });

  const parseOptions = useMemo(() => {
    const department = bundle?.departments.find((d) => d.id === selectedDepartmentId);
    const currentSemester = bundle?.semesters.find((s) => s.isCurrent)
      ?? bundle?.semesters.find((s) => s.id === selectedSemesterId);
    const knownFacultyByInitials: Record<string, { id: string; fullName: string }> = {};
    for (const f of bundle?.faculty ?? []) {
      if (!knownFacultyByInitials[f.initials]) {
        knownFacultyByInitials[f.initials] = { id: f.id, fullName: f.fullName };
      }
    }
    const knownCourseByCode: Record<string, { id: string; title?: string; isLab: boolean }> = {};
    for (const c of bundle?.courses ?? []) {
      if (!knownCourseByCode[c.code]) {
        knownCourseByCode[c.code] = { id: c.id, title: c.title, isLab: c.isLab };
      }
    }
    return {
      departmentId: department?.id ?? selectedDepartmentId,
      departmentCode: department?.code ?? 'CSE',
      fallbackSemesterId: currentSemester?.id,
      fallbackSemesterName: currentSemester?.name,
      knownFacultyByInitials,
      knownCourseByCode,
    };
  }, [bundle, selectedDepartmentId, selectedSemesterId]);

  const updateSlot = (kind: ImportKind, patch: Partial<SlotState>) => {
    setSlots((prev) => ({ ...prev, [kind]: { ...prev[kind], ...patch } }));
  };

  const handleFile = async (kind: ImportKind, file: File | null) => {
    setResults([]);
    setImportError(null);
    if (!file) {
      updateSlot(kind, { file: null, preview: null, error: null });
      return;
    }
    updateSlot(kind, { file, preview: null, parsing: true, error: null });
    try {
      const preview = await parseImportFile(file, { kind, ...parseOptions });
      updateSlot(kind, { preview, parsing: false });
    } catch (err) {
      updateSlot(kind, {
        parsing: false,
        preview: null,
        error: err instanceof Error ? err.message : 'That file could not be read. Please try another file.',
      });
    }
  };

  const previews = (['routine', 'registration'] as ImportKind[])
    .map((kind) => slots[kind].preview)
    .filter((p): p is ImportPreview => p !== null);
  const totalFlagged = previews.reduce((sum, p) => sum + p.flagged.length, 0);

  const handleImport = async () => {
    if (!firebaseUser.email || previews.length === 0) return;
    setImporting(true);
    setImportError(null);
    setResults([]);
    const done: Array<{ fileName: string; result: ImportApplyResult }> = [];
    try {
      for (const preview of previews) {
        const result = await applyImport(preview, firebaseUser.uid, firebaseUser.email, (d, total) => {
          setProgress({ done: d, total });
        });
        done.push({ fileName: preview.fileName, result });
      }
      setResults(done);
      setSlots({ routine: emptySlot, registration: emptySlot });
      await onImported();
    } catch (err) {
      setResults(done);
      setImportError(
        err instanceof Error
          ? `Import stopped: ${err.message}`
          : 'Import failed. Nothing was deleted; you can safely try again.',
      );
    } finally {
      setImporting(false);
      setProgress(null);
    }
  };

  const renderSlot = (
    kind: ImportKind,
    title: string,
    description: string,
    accept: string,
    Icon: typeof FileSpreadsheet,
  ) => {
    const slot = slots[kind];
    return (
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Icon className="h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
            {title}
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            role="button"
            tabIndex={0}
            aria-label={`Upload ${title}`}
            onClick={() => inputRefs.current[kind]?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') inputRefs.current[kind]?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              updateSlot(kind, { dragOver: true });
            }}
            onDragLeave={() => updateSlot(kind, { dragOver: false })}
            onDrop={(e) => {
              e.preventDefault();
              updateSlot(kind, { dragOver: false });
              void handleFile(kind, e.dataTransfer.files?.[0] ?? null);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              slot.dragOver ? 'border-blue-600 bg-blue-50' : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/50'
            }`}
          >
            <UploadCloud className="h-8 w-8 text-blue-700" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-900">
              {slot.file ? slot.file.name : 'Drag the file here, or tap to browse'}
            </span>
            <span className="text-xs text-slate-500">
              {slot.file ? formatSize(slot.file.size) : accept.replace(/\./g, '').toUpperCase().replace(/,/g, ' · ')}
            </span>
          </div>
          <input
            ref={(el) => { inputRefs.current[kind] = el; }}
            type="file"
            accept={accept}
            className="hidden"
            aria-label={`${title} file`}
            onChange={(e) => void handleFile(kind, e.target.files?.[0] ?? null)}
          />
          {slot.parsing && (
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Reading and parsing the file…
            </p>
          )}
          {slot.error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {slot.error}
            </div>
          )}
          {slot.preview && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {previewCounts(slot.preview).map((entry) => (
                  <Badge key={entry.label} variant={entry.label === 'Needs review' ? 'warning' : 'secondary'}>
                    {entry.label}: {entry.count}
                  </Badge>
                ))}
              </div>
              {slot.preview.schedules.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border border-slate-100">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Day</th>
                        <th className="px-3 py-2 font-semibold">Time</th>
                        <th className="px-3 py-2 font-semibold">Course</th>
                        <th className="px-3 py-2 font-semibold">Section</th>
                        <th className="px-3 py-2 font-semibold">Room</th>
                        <th className="px-3 py-2 font-semibold">Faculty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slot.preview.schedules.slice(0, 6).map((s) => (
                        <tr key={s.id} className="border-t border-slate-100 text-slate-700">
                          <td className="px-3 py-2 capitalize">{s.dayOfWeek.toLowerCase()}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{s.timeLabel}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{s.courseCode}</td>
                          <td className="px-3 py-2">{s.sectionLabel || '—'}</td>
                          <td className="px-3 py-2">{s.roomNumber}</td>
                          <td className="px-3 py-2">{s.facultyName ?? s.facultyInitials ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {slot.preview.warnings.length > 0 && (
                <ul className="space-y-1.5 text-xs leading-relaxed text-amber-800">
                  {slot.preview.warnings.slice(0, 8).map((warning) => (
                    <li key={warning} className="flex gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{warning}</span>
                    </li>
                  ))}
                  {slot.preview.warnings.length > 8 && (
                    <li>…and {slot.preview.warnings.length - 8} more notes.</li>
                  )}
                </ul>
              )}
              <Button variant="ghost" size="sm" onClick={() => void handleFile(kind, null)}>
                Remove file
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload &amp; Import</CardTitle>
          <CardDescription>
            Just upload the files. The website reads the class routine and the registration
            package, merges them with what is already on the site, and publishes the result.
            Re-uploading an updated file updates the same records instead of duplicating them.
            Rows that cannot be read confidently are never guessed; they go to Data Verification.
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        {renderSlot(
          'routine',
          'Class Routine (Excel or PDF)',
          'The official routine file with day, time, course, section, room, and faculty.',
          '.xlsx,.xls,.csv,.pdf',
          FileSpreadsheet,
        )}
        {renderSlot(
          'registration',
          'Registration Package (PDF or Excel)',
          'Course list with credits and prerequisites, faculty/advisor list, and academic calendar.',
          '.pdf,.xlsx,.xls,.csv',
          FileText,
        )}
      </div>

      {importError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {importError}
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-3 rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
          {results.map(({ fileName, result }) => (
            <p key={fileName} className="flex flex-wrap items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>{fileName}</strong> imported: {result.created} new records,{' '}
                {result.updated} updated
                {result.flagged > 0 ? `, ${result.flagged} sent to Data Verification` : ''}.
              </span>
            </p>
          ))}
          {results.flatMap(({ fileName, result }) => result.warnings.map((warning) => (
            <p key={`${fileName}-${warning}`} className="text-amber-800">
              <strong>{fileName}:</strong> {warning}
            </p>
          )))}
          {results.some((r) => r.result.flagged > 0) && (
            <Button size="sm" variant="outline" onClick={onReviewFlagged}>
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Review flagged rows in Data Verification
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-3xl border border-slate-100 bg-white p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          {previews.length === 0
            ? 'Upload at least one file above. You will see exactly what was found before anything is saved.'
            : `${previews.length} file${previews.length > 1 ? 's' : ''} parsed and ready. `
              + (totalFlagged > 0
                ? `${totalFlagged} row${totalFlagged > 1 ? 's' : ''} will go to Data Verification instead of being published.`
                : 'Everything parsed confidently.')}
        </p>
        <Button
          variant="success"
          size="lg"
          disabled={previews.length === 0 || importing}
          onClick={() => void handleImport()}
          className="w-full shrink-0 sm:w-auto"
        >
          {importing ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              {progress ? `Importing ${progress.done}/${progress.total}…` : 'Importing…'}
            </>
          ) : (
            <>
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
              Import into Website
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
