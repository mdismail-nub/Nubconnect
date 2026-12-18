import type { RefObject } from 'react';
import { CalendarDays, CalendarCheck2 } from 'lucide-react';
import { ROUTINE_DAYS } from '../lib/routine';
import type { ClassSchedule, DayOfWeek } from '../types/academic';

const DAY_LABELS: Record<DayOfWeek, string> = {
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
};

const COURSE_COLORS = [
  { background: '#d9ecff', foreground: '#123d7a' },
  { background: '#d9f5e8', foreground: '#125a43' },
  { background: '#e9ddff', foreground: '#4c3186' },
  { background: '#ffe8cc', foreground: '#7a4510' },
  { background: '#ffdce0', foreground: '#8b2637' },
  { background: '#d6f1ef', foreground: '#145a5a' },
];

function getCourseColor(code: string) {
  const hash = Array.from(code).reduce((total, character) => total + character.charCodeAt(0), 0);
  return COURSE_COLORS[hash % COURSE_COLORS.length];
}

interface RoutineDownloadSheetProps {
  captureRef: RefObject<HTMLDivElement | null>;
  section: string;
  schedules: ClassSchedule[];
}

function formatDayList(days: DayOfWeek[]) {
  const labels = days.map((day) => DAY_LABELS[day]);
  if (labels.length < 2) return labels[0] ?? '';
  return `${labels.slice(0, -1).join(', ')} & ${labels.at(-1)}`;
}

export function RoutineDownloadSheet({ captureRef, section, schedules }: RoutineDownloadSheetProps) {
  const emptyDays = ROUTINE_DAYS.filter((day) => !schedules.some((schedule) => schedule.dayOfWeek === day));

  return (
    <div
      ref={captureRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: '0',
        top: '0',
        zIndex: -1,
        pointerEvents: 'none',
        width: '1312px',
        padding: '46px',
        boxSizing: 'border-box',
        color: '#102f68',
        background: '#f8fcff',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '30px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{ color: '#0757b8', display: 'flex', alignItems: 'center' }}>
            <CalendarDays size={76} strokeWidth={1.6} />
          </div>
          <div style={{ width: '1px', height: '82px', background: '#8dc2ff' }} />
          <div>
            <h1 style={{ margin: 0, fontSize: '60px', lineHeight: 1.08, fontWeight: 750, letterSpacing: '-1.4px', color: '#0c2c67' }}>
              Class Routine
            </h1>
            <p style={{ margin: '8px 0 0', fontSize: '29px', color: '#4e78aa' }}>
              Northern University Bangladesh
            </p>
          </div>
        </div>
        <div style={{ borderRadius: '999px', padding: '13px 27px', background: '#cbe5ff', color: '#123d7a', fontSize: '30px', fontWeight: 700 }}>
          Section {section}
        </div>
      </header>

      <table style={{ width: '100%', borderSpacing: '0 10px', tableLayout: 'fixed', fontSize: '22px' }}>
        <colgroup>
          <col style={{ width: '19%' }} />
          <col style={{ width: '27%' }} />
          <col style={{ width: '22%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '18%' }} />
        </colgroup>
        <thead>
          <tr style={{ background: '#deefff', color: '#123d7a' }}>
            {['Day', 'Time', 'Course', 'Room', 'Faculty'].map((heading, index) => (
              <th key={heading} style={{ padding: '19px 21px', textAlign: index === 0 ? 'left' : 'center', fontSize: '24px', fontWeight: 700, borderRadius: index === 0 ? '14px 0 0 14px' : index === 4 ? '0 14px 14px 0' : undefined }}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        {ROUTINE_DAYS.map((day) => {
          const daySchedules = schedules
            .filter((schedule) => schedule.dayOfWeek === day)
            .sort((a, b) => a.slotIndex - b.slotIndex || a.roomNumber.localeCompare(b.roomNumber));
          if (!daySchedules.length) return null;

          return (
            <tbody key={day}>
              {daySchedules.map((schedule, index) => (
                <tr key={schedule.id}>
                  {index === 0 && (
                    <th
                      rowSpan={daySchedules.length}
                      style={{ padding: '20px', textAlign: 'left', verticalAlign: 'middle', background: '#e0f0ff', color: '#123d7a', fontSize: '27px', fontWeight: 700, borderRadius: '15px 0 0 15px', border: '1px solid #d1e8ff', borderRight: 0 }}
                    >
                      {DAY_LABELS[day]}
                    </th>
                  )}
                  <td style={{ padding: '14px 18px', textAlign: 'center', borderTop: '1px solid #d5eaff', borderBottom: index === daySchedules.length - 1 ? '1px solid #d5eaff' : undefined, borderLeft: '1px solid #d5eaff', fontSize: '19px', whiteSpace: 'nowrap' }}>
                    {schedule.timeLabel}
                  </td>
                  <td style={{ padding: '11px 14px', textAlign: 'center', borderTop: '1px solid #d5eaff', borderBottom: index === daySchedules.length - 1 ? '1px solid #d5eaff' : undefined }}>
                    <span style={{ display: 'inline-block', padding: '8px 18px', minWidth: '118px', borderRadius: '999px', background: getCourseColor(schedule.courseCode).background, color: getCourseColor(schedule.courseCode).foreground, fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {schedule.courseCode}
                    </span>
                  </td>
                  <td style={{ padding: '14px 12px', textAlign: 'center', borderTop: '1px solid #d5eaff', borderBottom: index === daySchedules.length - 1 ? '1px solid #d5eaff' : undefined, fontSize: '19px' }}>
                    {schedule.roomNumber}
                  </td>
                  <td style={{ padding: '14px 12px', textAlign: 'center', borderTop: '1px solid #d5eaff', borderBottom: index === daySchedules.length - 1 ? '1px solid #d5eaff' : undefined, borderRight: '1px solid #d5eaff', borderRadius: index === daySchedules.length - 1 ? '0 15px 15px 0' : undefined, fontSize: '19px' }}>
                    {schedule.facultyInitials || 'TBA'}
                  </td>
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>

      <footer style={{ display: 'flex', alignItems: 'center', gap: '22px', marginTop: '7px', padding: '20px 32px', borderRadius: '16px', background: '#e5f2ff', color: '#17477f' }}>
        <CalendarCheck2 size={48} strokeWidth={1.8} />
        <div style={{ width: '1px', height: '58px', background: '#8dc2ff' }} />
        <div>
          <div style={{ fontSize: '24px', fontWeight: 700 }}>
            {emptyDays.length ? formatDayList(emptyDays) : 'All scheduled days'}
          </div>
          <div style={{ marginTop: '4px', fontSize: '21px', color: '#4e78aa' }}>
            {emptyDays.length ? 'No classes.' : 'Have a great week.'}
          </div>
        </div>
      </footer>
    </div>
  );
}
