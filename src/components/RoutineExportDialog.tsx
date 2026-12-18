import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Check, Download, FileDown, ImageDown } from 'lucide-react';
import {
  EXPORT_THEMES,
  RoutineDownloadSheet,
  type ExportTheme,
  type RoutineExportInfo,
} from '../pages/RoutineDownloadSheet';
import { buildImagePdf, downloadBlob, pngDataUrlToJpeg } from '../lib/pdf';
import type { ClassSchedule } from '../types/academic';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/primitives';

export type ExportFormat = 'png' | 'pdf';

const SHEET_WIDTH: Record<ExportTheme, number> = {
  classic: 1400,
  modern: 1400,
  compact: 1280,
};

export function RoutineExportDialog({
  open,
  onOpenChange,
  initialFormat,
  info,
  schedules,
  fileBaseName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFormat: ExportFormat;
  info: RoutineExportInfo;
  schedules: ClassSchedule[];
  fileBaseName: string;
}) {
  const [theme, setTheme] = useState<ExportTheme>('classic');
  const [format, setFormat] = useState<ExportFormat>(initialFormat);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const captureRef = useRef<HTMLDivElement>(null);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const previewSheetRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(0.3);
  const [previewHeight, setPreviewHeight] = useState(320);

  const generatedDate = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  useEffect(() => {
    if (open) {
      setFormat(initialFormat);
      setError('');
      setDone('');
    }
  }, [open, initialFormat]);

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const wrap = previewWrapRef.current;
      const sheet = previewSheetRef.current;
      if (!wrap || !sheet) return;
      const scale = wrap.clientWidth / SHEET_WIDTH[theme];
      setPreviewScale(scale);
      setPreviewHeight(Math.ceil(sheet.scrollHeight * scale));
    };
    measure();
    const timer = window.setTimeout(measure, 60);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
    };
  }, [open, theme, schedules]);

  const handleDownload = async () => {
    if (!captureRef.current) return;
    setBusy(true);
    setError('');
    setDone('');
    try {
      const dataUrl = await toPng(captureRef.current, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
      });
      if (format === 'png') {
        const link = document.createElement('a');
        link.download = `${fileBaseName}-${theme}.png`;
        link.href = dataUrl;
        link.click();
      } else {
        const jpeg = await pngDataUrlToJpeg(dataUrl);
        const pdf = buildImagePdf(
          jpeg.bytes,
          jpeg.width,
          jpeg.height,
          `NUB Connect Class Routine — ${info.subtitle}`,
        );
        downloadBlob(
          new Blob([pdf.buffer as ArrayBuffer], { type: 'application/pdf' }),
          `${fileBaseName}-${theme}.pdf`,
        );
      }
      setDone(
        `Your ${format.toUpperCase()} timetable (${EXPORT_THEMES.find((t) => t.id === theme)?.name}) has been downloaded.`,
      );
    } catch {
      setError('Unable to generate the timetable file. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Download Routine</DialogTitle>
          <DialogDescription>
            Choose a theme, preview it, then download as PNG or PDF. The file contains only your
            timetable — no website navigation or buttons.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Export theme">
          {EXPORT_THEMES.map((item) => {
            const selected = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(item.id)}
                className={`rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  selected
                    ? 'border-blue-700 bg-blue-50'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{item.name}</span>
                  {selected && <Check className="h-4 w-4 text-blue-700" aria-hidden="true" />}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                  {item.description}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Preview — {EXPORT_THEMES.find((t) => t.id === theme)?.name}
          </p>
          <div
            ref={previewWrapRef}
            className="relative overflow-hidden rounded-xl border border-slate-200 bg-white"
            style={{ height: previewHeight }}
            aria-hidden="true"
          >
            <div
              style={{
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
                width: SHEET_WIDTH[theme],
              }}
            >
              <div ref={previewSheetRef}>
                <RoutineDownloadSheet
                  theme={theme}
                  info={info}
                  schedules={schedules}
                  generatedDate={generatedDate}
                />
              </div>
            </div>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </p>
        )}
        {done && (
          <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
            {done}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="radiogroup" aria-label="File format">
            {(['png', 'pdf'] as ExportFormat[]).map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={format === f}
                onClick={() => setFormat(f)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  format === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f === 'png' ? (
                  <ImageDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                )}
                {f.toUpperCase()}
              </button>
            ))}
          </div>
          <Button onClick={() => void handleDownload()} disabled={busy || schedules.length === 0}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Preparing…' : `Download ${format.toUpperCase()}`}
          </Button>
        </div>

        {/* Full-size capture target (off-screen, not display:none) */}
        <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, zIndex: -1 }}>
          <RoutineDownloadSheet
            captureRef={captureRef}
            theme={theme}
            info={info}
            schedules={schedules}
            generatedDate={generatedDate}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
