import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Download, FileDown, ImageDown } from 'lucide-react';
import {
  ROUTINE_SHEET_WIDTH,
  RoutineDownloadSheet,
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
      const scale = wrap.clientWidth / ROUTINE_SHEET_WIDTH;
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
  }, [open, schedules]);

  const handleDownload = async () => {
    if (!captureRef.current) return;
    setBusy(true);
    setError('');
    setDone('');
    try {
      // Wait for Inter so text is measured/rendered with the real font
      // (fallback-font metrics are wider and caused overlapping text).
      await document.fonts.ready;
      const node = captureRef.current;
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        width: node.scrollWidth,
        height: node.scrollHeight,
        backgroundColor: '#f4f9ff',
        cacheBust: true,
      });
      if (format === 'png') {
        const link = document.createElement('a');
        link.download = `${fileBaseName}.png`;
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
          `${fileBaseName}.pdf`,
        );
      }
      setDone(`Your routine ${format.toUpperCase()} has been downloaded.`);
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
            Preview your routine, then download it as PNG or PDF.
          </DialogDescription>
        </DialogHeader>


        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold text-slate-800">Preview</p>
          <div
            ref={previewWrapRef}
            className="relative overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-soft"
            style={{ height: previewHeight }}
            aria-hidden="true"
          >
            <div
              style={{
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
                width: ROUTINE_SHEET_WIDTH,
              }}
            >
              <div ref={previewSheetRef}>
                <RoutineDownloadSheet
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
          <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1" role="radiogroup" aria-label="File format">
            {(['png', 'pdf'] as ExportFormat[]).map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={format === f}
                onClick={() => setFormat(f)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                  format === f ? 'bg-blue-700 text-white shadow-md' : 'text-slate-700 hover:bg-white hover:text-slate-900'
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
          <Button size="lg" variant="success" className="w-full sm:w-auto" onClick={() => void handleDownload()} disabled={busy || schedules.length === 0}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Preparing…' : `Download ${format.toUpperCase()}`}
          </Button>
        </div>

        {/* Full-size capture target (off-screen, not display:none) */}
        <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, zIndex: -1 }}>
          <RoutineDownloadSheet
            captureRef={captureRef}
            info={info}
            schedules={schedules}
            generatedDate={generatedDate}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
