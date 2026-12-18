import { AlertTriangle, Clock3, FlaskConical, MapPin } from 'lucide-react';
import { ROUTINE_DAYS, ROUTINE_SLOTS } from '../lib/routine';
import { timeToMinutes } from '../lib/validation';
import type { ClassSchedule, DayOfWeek } from '../types/academic';
import { Badge } from './ui/primitives';

export const DAY_LABELS: Record<DayOfWeek, string> = {
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
};

const WEEKDAY_BY_INDEX: Record<number, DayOfWeek | null> = {
  0: 'SUNDAY',
  1: 'MONDAY',
  2: 'TUESDAY',
  3: 'WEDNESDAY',
  4: 'THURSDAY',
  5: null, // Friday — no classes in the published routine
  6: 'SATURDAY',
};

export function todayRoutineDay(now: Date = new Date()): DayOfWeek | null {
  return WEEKDAY_BY_INDEX[now.getDay()];
}

export type ClassTiming = 'now' | 'up-next' | null;

/** Which of today's classes is running now / up next, by schedule id. */
export function classTimings(
  schedules: ClassSchedule[],
  now: Date = new Date(),
): Map<string, ClassTiming> {
  const result = new Map<string, ClassTiming>();
  const today = todayRoutineDay(now);
  if (!today) return result;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todays = schedules
    .filter((s) => s.dayOfWeek === today)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  let upNextAssigned = false;
  for (const entry of todays) {
    const start = timeToMinutes(entry.startTime);
    const end = timeToMinutes(entry.endTime);
    if (nowMinutes >= start && nowMinutes < end) {
      result.set(entry.id, 'now');
    } else if (!upNextAssigned && start > nowMinutes) {
      result.set(entry.id, 'up-next');
      upNextAssigned = true;
    }
  }
  return result;
}

export function facultyLabel(entry: ClassSchedule): string | null {
  if (entry.facultyName && entry.facultyInitials) {
    return `${entry.facultyName} (${entry.facultyInitials})`;
  }
  return entry.facultyName ?? entry.facultyInitials ?? null;
}

export function ClassCard({
  entry,
  timing,
  conflicting,
  showSection,
  compact,
}: {
  entry: ClassSchedule;
  timing?: ClassTiming;
  conflicting?: boolean;
  showSection?: boolean;
  compact?: boolean;
}) {
  const faculty = facultyLabel(entry);
  return (
    <div
      className={`rounded-xl border p-2.5 text-left ${
        conflicting
          ? 'border-red-400 bg-red-50 ring-1 ring-red-300'
          : timing === 'now'
            ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400'
            : timing === 'up-next'
              ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-300'
              : entry.isLab
                ? 'border-blue-300 bg-blue-50'
                : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm font-extrabold tracking-tight text-slate-900">{entry.courseCode}</span>
        {entry.isLab && (
          <Badge variant="default" className="px-1.5 py-0 text-[11px]">
            <FlaskConical className="h-3 w-3" aria-hidden="true" /> Lab
          </Badge>
        )}
        {timing === 'now' && (
          <Badge variant="success" className="px-1.5 py-0 text-[11px]">Now</Badge>
        )}
        {timing === 'up-next' && (
          <Badge variant="warning" className="px-1.5 py-0 text-[11px]">Up next</Badge>
        )}
        {conflicting && (
          <Badge variant="danger" className="px-1.5 py-0 text-[11px]">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Conflict
          </Badge>
        )}
      </div>
      {entry.courseTitle && !compact && (
        <p className="mt-1 text-xs leading-snug text-slate-700">{entry.courseTitle}</p>
      )}
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1 font-bold text-blue-800">
          <MapPin className="h-3 w-3" aria-hidden="true" /> Room {entry.roomNumber}
        </span>
        {showSection && <span>Section {entry.sectionLabel}</span>}
        {faculty && <span title={entry.facultyName ? undefined : 'Faculty initials as published'}>{faculty}</span>}
      </p>
    </div>
  );
}

/**
 * Weekly timetable: Time rows × Saturday–Thursday columns.
 * Scrolls horizontally inside its container on narrow screens.
 */
export function WeeklyTimetable({
  schedules,
  conflictingIds,
  showSection,
  now,
}: {
  schedules: ClassSchedule[];
  conflictingIds?: Set<string>;
  showSection?: boolean;
  now?: Date;
}) {
  const today = todayRoutineDay(now);
  const timings = classTimings(schedules, now);
  const slots = ROUTINE_SLOTS.filter(
    (slot) =>
      schedules.some((s) => s.slotIndex === slot.slotIndex) || slot.slotIndex <= 5,
  );

  return (
    <div className="overflow-x-auto rounded-3xl border border-slate-100 bg-white shadow-soft">
      <table className="w-full min-w-[920px] border-collapse text-left">
        <caption className="sr-only">Weekly class timetable, Saturday to Thursday</caption>
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50">
            <th scope="col" className="w-32 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Time
            </th>
            {ROUTINE_DAYS.map((day) => (
              <th
                key={day}
                scope="col"
                className={`border-l border-slate-200 px-3 py-3 text-sm font-semibold ${
                  day === today ? 'bg-blue-700 text-white' : 'text-slate-800'
                }`}
              >
                {DAY_LABELS[day]}
                {day === today && (
                  <span className="ml-2 rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-extrabold uppercase text-white">Today</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {slots.map((slot) => (
            <tr key={slot.slotIndex} className="align-top">
              <th scope="row" className="bg-slate-50/60 px-4 py-3">
                <span className="flex items-start gap-1.5 text-xs font-semibold text-slate-700">
                  <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="tabular-nums">{slot.timeLabel}</span>
                </span>
              </th>
              {ROUTINE_DAYS.map((day) => {
                const matches = schedules.filter(
                  (s) => s.dayOfWeek === day && s.slotIndex === slot.slotIndex,
                );
                return (
                  <td
                    key={day}
                    className={`border-l border-slate-200 p-2 ${day === today ? 'bg-blue-50/70' : ''}`}
                  >
                    {matches.length === 0 ? (
                      <span className="block px-1 py-2 text-xs text-slate-300" aria-label="No class">
                        —
                      </span>
                    ) : (
                      <div className="space-y-2">
                        {matches.map((entry) => (
                          <ClassCard
                            key={entry.id}
                            entry={entry}
                            timing={timings.get(entry.id) ?? null}
                            conflicting={conflictingIds?.has(entry.id)}
                            showSection={showSection}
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
    </div>
  );
}

export function TimetableLegend({ showConflict }: { showConflict?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500" aria-label="Timetable legend">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm border border-slate-200 bg-white" /> Lecture
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm border border-blue-200 bg-blue-50" /> Lab
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm border border-emerald-300 bg-emerald-50" /> Happening now
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Badge variant="warning" className="px-1.5 py-0 text-[11px]">Up next</Badge> Next class today
      </span>
      {showConflict && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-red-300 bg-red-50" /> Time conflict
        </span>
      )}
      <span className="inline-flex items-center gap-1.5 text-slate-400">— No class</span>
    </div>
  );
}
