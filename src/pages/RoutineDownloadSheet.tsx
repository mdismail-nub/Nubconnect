import type { CSSProperties, RefObject } from 'react';
import { ROUTINE_DAYS, ROUTINE_SLOTS } from '../lib/routine';
import type { ClassSchedule, DayOfWeek } from '../types/academic';

export type ExportTheme = 'classic' | 'modern' | 'compact';

export const EXPORT_THEMES: Array<{ id: ExportTheme; name: string; description: string }> = [
  {
    id: 'classic',
    name: 'Classic University',
    description: 'Clean institutional timetable with navy headings.',
  },
  {
    id: 'modern',
    name: 'Modern Minimal',
    description: 'Rounded class cards, soft blue, generous whitespace.',
  },
  {
    id: 'compact',
    name: 'Compact Schedule',
    description: 'Space-efficient grid for mobile sharing and printing.',
  },
];

export interface RoutineExportInfo {
  departmentName: string;
  termName?: string;
  subtitle: string;
  showSection?: boolean;
}

const DAY_SHORT: Record<DayOfWeek, string> = {
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
};

const FONT = "'Inter', 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
const NAVY = '#243B70';
const SECONDARY = '#5276B9';
const INK = '#172033';
const MUTED = '#687386';
const BORDER = '#E7EAF0';

function facultyText(entry: ClassSchedule): string {
  if (entry.facultyName && entry.facultyInitials) return `${entry.facultyName} (${entry.facultyInitials})`;
  return entry.facultyName ?? entry.facultyInitials ?? 'Faculty not listed';
}

function cellEntries(schedules: ClassSchedule[], day: DayOfWeek, slotIndex: number) {
  return schedules.filter((s) => s.dayOfWeek === day && s.slotIndex === slotIndex);
}

function usedSlots(schedules: ClassSchedule[]) {
  return ROUTINE_SLOTS.filter(
    (slot) => schedules.some((s) => s.slotIndex === slot.slotIndex) || slot.slotIndex <= 5,
  );
}

function Header({ info, theme }: { info: RoutineExportInfo; theme: ExportTheme }) {
  if (theme === 'modern') {
    return (
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 44, height: 44, borderRadius: 12, background: NAVY, color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: 22,
            }}
          >
            N
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: NAVY, letterSpacing: 0.4 }}>
              NUB CONNECT
            </div>
            <div style={{ fontSize: 13, color: MUTED }}>Northern University Bangladesh</div>
          </div>
        </div>
        <h1 style={{ margin: '26px 0 6px', fontSize: 40, fontWeight: 800, color: INK, letterSpacing: -0.5 }}>
          Class Routine
        </h1>
        <p style={{ margin: 0, fontSize: 17, color: MUTED }}>
          {info.subtitle}
          {info.termName ? ` · ${info.termName}` : ''} · {info.departmentName}
        </p>
      </div>
    );
  }

  if (theme === 'compact') {
    return (
      <div
        style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
          borderBottom: `2px solid ${NAVY}`, paddingBottom: 10, marginBottom: 14,
        }}
      >
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: NAVY }}>
            Class Routine — {info.subtitle}
          </div>
          <div style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>
            Northern University Bangladesh · {info.departmentName}
            {info.termName ? ` · ${info.termName}` : ''}
          </div>
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: SECONDARY }}>NUB Connect</div>
      </div>
    );
  }

  return (
    <div style={{ textAlign: 'center', marginBottom: 24 }}>
      <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: 3, color: SECONDARY }}>
        NORTHERN UNIVERSITY BANGLADESH
      </div>
      <h1 style={{ margin: '8px 0 4px', fontSize: 36, fontWeight: 800, color: NAVY }}>
        Class Routine
      </h1>
      <p style={{ margin: 0, fontSize: 16, color: INK }}>
        {info.departmentName}
        {info.termName ? ` · ${info.termName}` : ''}
      </p>
      <div
        style={{
          display: 'inline-block', marginTop: 12, padding: '6px 18px', borderRadius: 999,
          background: '#EEF2F9', color: NAVY, fontSize: 15, fontWeight: 700,
        }}
      >
        {info.subtitle}
      </div>
      <div style={{ marginTop: 16, height: 3, background: NAVY, borderRadius: 2 }} />
    </div>
  );
}

function Footer({ theme, generatedDate }: { theme: ExportTheme; generatedDate: string }) {
  return (
    <div
      style={{
        marginTop: theme === 'compact' ? 12 : 22,
        paddingTop: 12,
        borderTop: `1px solid ${BORDER}`,
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: 12.5,
        color: MUTED,
      }}
    >
      <span>Generated with NUB Connect · nubconnect.vercel.app</span>
      <span>Generated on {generatedDate}</span>
    </div>
  );
}

function EntryBlock({
  entry,
  theme,
  showSection,
}: {
  entry: ClassSchedule;
  theme: ExportTheme;
  showSection?: boolean;
}) {
  if (theme === 'compact') {
    return (
      <div style={{ lineHeight: 1.35 }}>
        <span style={{ fontWeight: 700, color: INK }}>{entry.courseCode}</span>
        {entry.isLab && <span style={{ color: SECONDARY, fontWeight: 700 }}> (Lab)</span>}
        <div style={{ fontSize: 11.5, color: MUTED }}>
          Room {entry.roomNumber}
          {showSection ? ` · Sec ${entry.sectionLabel}` : ''} · {facultyText(entry)}
        </div>
      </div>
    );
  }

  if (theme === 'modern') {
    return (
      <div
        style={{
          background: entry.isLab ? '#EEF2F9' : '#F7F8FC',
          border: `1px solid ${entry.isLab ? '#B9CBE6' : BORDER}`,
          borderRadius: 14,
          padding: '10px 12px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
          <span style={{ fontWeight: 800, fontSize: 15, color: INK }}>{entry.courseCode}</span>
          {entry.isLab && (
            <span
              style={{
                fontSize: 10.5, fontWeight: 700, color: NAVY, background: '#DCE6F4',
                borderRadius: 999, padding: '2px 8px', whiteSpace: 'nowrap',
              }}
            >
              LAB
            </span>
          )}
        </div>
        {entry.courseTitle && (
          <div style={{ fontSize: 12.5, color: '#38445C', marginTop: 3, lineHeight: 1.35 }}>
            {entry.courseTitle}
          </div>
        )}
        <div style={{ fontSize: 12, color: MUTED, marginTop: 6, lineHeight: 1.4 }}>
          Room {entry.roomNumber}
          {showSection ? ` · Section ${entry.sectionLabel}` : ''}
          <br />
          {facultyText(entry)}
        </div>
      </div>
    );
  }

  return (
    <div style={{ lineHeight: 1.4 }}>
      <div style={{ fontWeight: 800, fontSize: 14.5, color: NAVY }}>
        {entry.courseCode}
        {entry.isLab && <span style={{ color: SECONDARY, fontWeight: 700 }}> · Lab</span>}
      </div>
      {entry.courseTitle && (
        <div style={{ fontSize: 12.5, color: INK, marginTop: 2 }}>{entry.courseTitle}</div>
      )}
      <div style={{ fontSize: 12, color: MUTED, marginTop: 3 }}>
        Room {entry.roomNumber}
        {showSection ? ` · Section ${entry.sectionLabel}` : ''} · {facultyText(entry)}
      </div>
    </div>
  );
}

const THEME_LAYOUT: Record<ExportTheme, { width: number; padding: number; cellPadding: number }> = {
  classic: { width: 1400, padding: 48, cellPadding: 12 },
  modern: { width: 1400, padding: 56, cellPadding: 8 },
  compact: { width: 1280, padding: 36, cellPadding: 8 },
};

/**
 * A designed timetable document for PNG/PDF export — never a page screenshot.
 * Inline styles only, so html-to-image renders it faithfully.
 */
export function RoutineDownloadSheet({
  captureRef,
  theme,
  info,
  schedules,
  generatedDate,
}: {
  captureRef?: RefObject<HTMLDivElement | null>;
  theme: ExportTheme;
  info: RoutineExportInfo;
  schedules: ClassSchedule[];
  generatedDate: string;
}) {
  const layout = THEME_LAYOUT[theme];
  const slots = usedSlots(schedules);

  const thBase: CSSProperties = {
    textAlign: 'left',
    fontWeight: 700,
    color: theme === 'classic' ? '#FFFFFF' : NAVY,
    background: theme === 'classic' ? NAVY : theme === 'modern' ? 'transparent' : '#EEF2F9',
    border: theme === 'modern' ? 'none' : `1px solid ${theme === 'classic' ? NAVY : BORDER}`,
    padding: theme === 'compact' ? '8px 10px' : '12px 14px',
    fontSize: theme === 'compact' ? 13 : 15,
  };
  const tdBase: CSSProperties = {
    verticalAlign: 'top',
    border: theme === 'modern' ? 'none' : `1px solid ${BORDER}`,
    padding: layout.cellPadding,
    background: '#FFFFFF',
  };

  return (
    <div
      ref={captureRef}
      style={{
        width: layout.width,
        padding: layout.padding,
        background: '#FFFFFF',
        color: INK,
        fontFamily: FONT,
        boxSizing: 'border-box',
      }}
    >
      <Header info={info} theme={theme} />
      <table
        style={{
          width: '100%',
          borderCollapse: theme === 'modern' ? 'separate' : 'collapse',
          borderSpacing: theme === 'modern' ? 8 : 0,
          tableLayout: 'fixed',
        }}
      >
        <colgroup>
          <col style={{ width: theme === 'compact' ? 128 : 150 }} />
          {ROUTINE_DAYS.map((day) => (
            <col key={day} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th style={thBase}>Time</th>
            {ROUTINE_DAYS.map((day) => (
              <th key={day} style={thBase}>
                {DAY_SHORT[day]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => (
            <tr key={slot.slotIndex}>
              <th
                style={{
                  ...tdBase,
                  background: theme === 'modern' ? 'transparent' : '#F7F8FC',
                  fontSize: theme === 'compact' ? 12 : 13.5,
                  fontWeight: 700,
                  color: '#38445C',
                  lineHeight: 1.4,
                  textAlign: 'left',
                  whiteSpace: 'pre-line',
                }}
              >
                {slot.timeLabel.replace(' - ', '\n– ')}
              </th>
              {ROUTINE_DAYS.map((day) => {
                const matches = cellEntries(schedules, day, slot.slotIndex);
                return (
                  <td key={day} style={tdBase}>
                    {matches.length === 0 ? (
                      <span style={{ color: '#C3CAD8', fontSize: 14 }}>—</span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {matches.map((entry) => (
                          <EntryBlock
                            key={entry.id}
                            entry={entry}
                            theme={theme}
                            showSection={info.showSection}
                          />
                        ))}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Footer theme={theme} generatedDate={generatedDate} />
    </div>
  );
}
