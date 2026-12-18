import type { CSSProperties, RefObject } from 'react';
import type { ClassSchedule, DayOfWeek } from '../types/academic';

export interface RoutineExportInfo {
  departmentName: string;
  termName?: string;
  subtitle: string;
  /** Text for the header pill, e.g. "Section 5A" or the student's name. */
  pillLabel?: string;
  showSection?: boolean;
}

export const ROUTINE_SHEET_WIDTH = 1080;

const ALL_DAYS: DayOfWeek[] = [
  'SATURDAY',
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
];

const DAY_NAME: Record<DayOfWeek, string> = {
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
};

const FONT = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";
const NAVY = '#0b3b8c';
const MUTED_BLUE = '#5b7ca8';
const BG = '#f4f9ff';
const HEADER_BAR = '#dceeff';
const DAY_CELL = '#e3f1ff';
const BORDER = '#d7e7f8';
const HAIRLINE = '#e6f0fb';

const COURSE_COLORS = ['#c7e3ff', '#c9ecd9', '#ddd0f7', '#fde0bd', '#f9cdd3', '#c2e8e4'];

function courseColor(courseCode: string): string {
  let hash = 0;
  for (let i = 0; i < courseCode.length; i += 1) {
    hash = (hash * 31 + courseCode.charCodeAt(i)) >>> 0;
  }
  return COURSE_COLORS[hash % COURSE_COLORS.length];
}

function formatTime(hhmm: string): { label: string; meridiem: string } {
  const [hRaw, mRaw] = hhmm.split(':');
  const h = Number(hRaw);
  const meridiem = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return { label: `${hour12}:${mRaw}`, meridiem };
}

/** "9:30 – 10:50 AM" when both ends share a meridiem, else "11:00 AM – 12:20 PM". */
function timeRange(entry: ClassSchedule): string {
  const start = formatTime(entry.startTime);
  const end = formatTime(entry.endTime);
  if (start.meridiem === end.meridiem) {
    return `${start.label} – ${end.label} ${end.meridiem}`;
  }
  return `${start.label} ${start.meridiem} – ${end.label} ${end.meridiem}`;
}

function facultyText(entry: ClassSchedule): string {
  return entry.facultyInitials ?? entry.facultyName ?? '—';
}

function joinDayNames(days: DayOfWeek[]): string {
  const names = days.map((d) => DAY_NAME[d]);
  if (names.length <= 1) return names.join('');
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

// Inner width 984 (1080 - 48*2). Worst cases: Wednesday, 11:00 AM – 12:20 PM,
// MATH2103 Lab pill, 310TB, 4-letter initials — all fit with margin (see report).
const COLUMNS = '200px 292px 212px 116px 164px';
const ROW_COLUMNS = '292px 212px 116px 164px';

const rowGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: COLUMNS,
  alignItems: 'center',
};

function CalendarIcon({ check = false, size = 64 }: { check?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#1663c7"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 10h18" />
      <path d="M8 3v4M16 3v4" />
      {check && (
        <>
          <circle cx="17.5" cy="17.5" r="4" fill={BG} />
          <path d="m15.8 17.5 1.2 1.2 2.2-2.4" />
        </>
      )}
    </svg>
  );
}

/**
 * The single routine download template (md's reference design): light blue
 * sheet, calendar header with section pill, day blocks with pastel course
 * pills, and a "no classes" footer for empty days. Inline styles only, so
 * html-to-image renders it faithfully at a fixed design width.
 */
export function RoutineDownloadSheet({
  captureRef,
  info,
  schedules,
  generatedDate,
}: {
  captureRef?: RefObject<HTMLDivElement | null>;
  info: RoutineExportInfo;
  schedules: ClassSchedule[];
  generatedDate: string;
}) {
  const byDay = ALL_DAYS.map((day) => ({
    day,
    entries: schedules
      .filter((s) => s.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.slotIndex - b.slotIndex),
  }));
  const classDays = byDay.filter((d) => d.entries.length > 0);
  const emptyDays = byDay.filter((d) => d.entries.length === 0).map((d) => d.day);
  const pill = info.pillLabel ?? info.subtitle;

  return (
    <div
      ref={captureRef}
      style={{
        width: ROUTINE_SHEET_WIDTH,
        padding: '52px 48px 44px',
        background: BG,
        color: NAVY,
        fontFamily: FONT,
        boxSizing: 'border-box',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Pale curved corner accents */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', top: -110, left: -110, width: 220, height: 220,
          borderRadius: '50%', background: '#dceeff',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', bottom: -120, right: -120, width: 240, height: 240,
          borderRadius: '50%', background: '#dceeff',
        }}
      />

      <div style={{ position: 'relative' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginBottom: 36, lineHeight: 1.25 }}>
          <CalendarIcon />
          <div style={{ width: 1, alignSelf: 'stretch', background: '#bcd6f5' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 54, fontWeight: 800, letterSpacing: -1, lineHeight: 1.05 }}>
              Class Routine
            </div>
            <div style={{ fontSize: 25, color: MUTED_BLUE, marginTop: 6, lineHeight: 1.3, overflowWrap: 'break-word' }}>
              Northern University Bangladesh
            </div>
          </div>
          <div
            style={{
              background: '#c7e3ff', color: NAVY, fontSize: 27, fontWeight: 800,
              borderRadius: 999, padding: '14px 30px', lineHeight: 1.25,
              maxWidth: 340, minWidth: 0, textAlign: 'center', overflowWrap: 'break-word',
            }}
          >
            {pill}
          </div>
        </div>

        {/* Column header bar */}
        <div
          style={{
            ...rowGrid,
            background: HEADER_BAR,
            borderRadius: 16,
            padding: '18px 0',
            border: '1.5px solid transparent',
            boxSizing: 'border-box',
            fontSize: 24,
            fontWeight: 800,
            lineHeight: 1.3,
            marginBottom: 14,
          }}
        >
          <span style={{ paddingLeft: 24 }}>Day</span>
          <span style={{ paddingLeft: 28 }}>Time</span>
          <span>Course</span>
          <span>Room</span>
          <span>Faculty</span>
        </div>

        {/* Day blocks */}
        {classDays.map(({ day, entries }) => (
          <div
            key={day}
            style={{
              display: 'grid',
              gridTemplateColumns: '200px 1fr',
              border: `1.5px solid ${BORDER}`,
              borderRadius: 18,
              overflow: 'hidden',
              marginBottom: 14,
              background: '#ffffff',
            }}
          >
            <div
              style={{
                background: DAY_CELL,
                display: 'flex',
                alignItems: 'center',
                padding: '0 12px 0 24px',
                fontSize: 28,
                fontWeight: 800,
                lineHeight: 1.25,
                overflowWrap: 'break-word',
              }}
            >
              {DAY_NAME[day]}
            </div>
            <div>
              {entries.map((entry, index) => (
                <div
                  key={entry.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: ROW_COLUMNS,
                    alignItems: 'center',
                    padding: '18px 0',
                    lineHeight: 1.3,
                    borderTop: index === 0 ? 'none' : `1.5px solid ${HAIRLINE}`,
                    fontSize: 23,
                    fontWeight: 500,
                  }}
                >
                  <span style={{ paddingLeft: 28, paddingRight: 8, whiteSpace: 'nowrap', lineHeight: 1.3 }}>{timeRange(entry)}</span>
                  <span>
                    <span
                      style={{
                        display: 'inline-block',
                        background: courseColor(entry.courseCode),
                        color: NAVY,
                        fontWeight: 800,
                        fontSize: 22,
                        borderRadius: 12,
                        padding: '7px 18px',
                        whiteSpace: 'nowrap',
                        lineHeight: 1.3,
                      }}
                    >
                      {entry.courseCode}
                      {entry.isLab ? ' Lab' : ''}
                    </span>
                  </span>
                  <span style={{ minWidth: 0, lineHeight: 1.3, overflowWrap: 'break-word' }}>
                    {entry.roomNumber}
                    {info.showSection && (
                      <span style={{ display: 'block', fontSize: 17, color: MUTED_BLUE, lineHeight: 1.3 }}>
                        Sec {entry.sectionLabel}
                      </span>
                    )}
                  </span>
                  <span style={{ fontWeight: 600, minWidth: 0, paddingRight: 16, lineHeight: 1.3, overflowWrap: 'break-word' }}>{facultyText(entry)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* No-classes footer */}
        {emptyDays.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 26,
              background: HEADER_BAR,
              borderRadius: 18,
              padding: '24px 32px',
              marginTop: 4,
              lineHeight: 1.3,
            }}
          >
            <CalendarIcon check size={52} />
            <div style={{ width: 1, alignSelf: 'stretch', background: '#bcd6f5' }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 27, fontWeight: 800, lineHeight: 1.3, overflowWrap: 'break-word' }}>{joinDayNames(emptyDays)}</div>
              <div style={{ fontSize: 21, color: MUTED_BLUE, marginTop: 3, lineHeight: 1.3 }}>No classes.</div>
            </div>
          </div>
        )}

        <div
          style={{
            marginTop: 26,
            textAlign: 'center',
            fontSize: 16,
            color: MUTED_BLUE,
            lineHeight: 1.35,
            overflowWrap: 'break-word',
          }}
        >
          {info.departmentName}
          {info.termName ? ` · ${info.termName}` : ''} · Generated {generatedDate} · nubhelp.vercel.app
        </div>
      </div>
    </div>
  );
}
