import type { ClassSchedule, Room, RoomReservation } from '../types/academic';
import {
  getDayOfWeekFromDate,
  intervalsOverlap,
  isDateTimeInPast,
  timeToMinutes,
  validateTimeRange,
} from './validation';

export type RoomAvailabilityStatus =
  | 'available'
  | 'occupied'
  | 'capacity_exceeded'
  | 'availability_not_confirmed';

export interface RoomAvailabilityResult {
  room: Room;
  status: RoomAvailabilityStatus;
  reason: string;
  conflictingItems: Array<{
    source: 'class_schedule' | 'reservation' | 'capacity' | 'unconfirmed';
    label: string;
    timeRange?: string;
  }>;
}

export interface AvailabilitySearchInput {
  date: string;
  startTime: string;
  endTime: string;
  expectedParticipants: number;
  now?: Date;
}

export function validateAvailabilitySearch(input: AvailabilitySearchInput): { valid: boolean; error?: string } {
  const timeCheck = validateTimeRange(input.startTime, input.endTime);
  if (!timeCheck.valid) {
    return { valid: false, error: timeCheck.error };
  }
  if (!Number.isFinite(input.expectedParticipants) || input.expectedParticipants < 1) {
    return { valid: false, error: 'Expected participants must be at least 1.' };
  }
  if (isDateTimeInPast(input.date, input.startTime, input.now ?? new Date())) {
    return { valid: false, error: 'Cannot search or request room bookings in the past.' };
  }
  return { valid: true };
}

export function evaluateRoomAvailability(
  room: Room,
  input: AvailabilitySearchInput,
  schedules: ClassSchedule[],
  reservations: RoomReservation[],
): RoomAvailabilityResult {
  const startMinutes = timeToMinutes(input.startTime);
  const endMinutes = timeToMinutes(input.endTime);
  const dayOfWeek = getDayOfWeekFromDate(input.date);

  const conflicts: RoomAvailabilityResult['conflictingItems'] = [];

  if (!room.isActive) {
    conflicts.push({
      source: 'unconfirmed',
      label: 'Room is currently inactive.',
    });
    return {
      room,
      status: 'availability_not_confirmed',
      reason: 'Availability not confirmed (room inactive).',
      conflictingItems: conflicts,
    };
  }

  // 1. Check authoritative class timetable (unless Friday or unscheduled)
  if (dayOfWeek && dayOfWeek !== 'FRIDAY') {
    for (const sched of schedules) {
      if (sched.roomId !== room.id) continue;
      if (!sched.isPublished || sched.verificationStatus !== 'verified') continue;
      if (sched.dayOfWeek !== dayOfWeek) continue;
      const schedStart = timeToMinutes(sched.startTime);
      const schedEnd = timeToMinutes(sched.endTime);
      if (intervalsOverlap(startMinutes, endMinutes, schedStart, schedEnd)) {
        conflicts.push({
          source: 'class_schedule',
          label: `${sched.courseCode}${sched.sectionLabel ? ` (${sched.sectionLabel})` : ''}`,
          timeRange: sched.timeLabel,
        });
      }
    }
  }

  // 2. Check authoritative room reservations (approved bookings, exams, meetings, admin blocks)
  for (const res of reservations) {
    if (res.roomId !== room.id) continue;
    if (res.status !== 'approved') continue;
    if (res.date !== input.date) continue;
    if (intervalsOverlap(startMinutes, endMinutes, res.startMinutes, res.endMinutes)) {
      conflicts.push({
        source: 'reservation',
        label: res.publicLabel,
        timeRange: `${res.startTime} - ${res.endTime}`,
      });
    }
  }

  if (conflicts.length > 0) {
    return {
      room,
      status: 'occupied',
      reason: `Occupied: ${conflicts.map((c) => c.label).join('; ')}`,
      conflictingItems: conflicts,
    };
  }

  // 3. Check verified capacity constraint
  if (room.capacityVerified && typeof room.verifiedCapacity === 'number') {
    if (input.expectedParticipants > room.verifiedCapacity) {
      return {
        room,
        status: 'capacity_exceeded',
        reason: `Capacity exceeded (${input.expectedParticipants} requested, verified capacity ${room.verifiedCapacity}).`,
        conflictingItems: [
          {
            source: 'capacity',
            label: `Max verified capacity: ${room.verifiedCapacity}`,
          },
        ],
      };
    }
  }

  // 4. Critical Rule: Never treat an empty class-routine slot as proof that a room is available!
  // If availabilityConfirmed is false or capacityVerified is false, display "Availability not confirmed".
  if (!room.availabilityConfirmed || !room.capacityVerified || typeof room.verifiedCapacity !== 'number') {
    return {
      room,
      status: 'availability_not_confirmed',
      reason: 'Availability not confirmed — verified capacity and administrative confirmation required.',
      conflictingItems: [
        {
          source: 'unconfirmed',
          label: 'Room metadata incomplete or unconfirmed by administration',
        },
      ],
    };
  }

  return {
    room,
    status: 'available',
    reason: `Confirmed available (verified capacity ${room.verifiedCapacity}).`,
    conflictingItems: [],
  };
}

export function checkReservationOverlap(
  candidate: { roomId: string; date: string; startMinutes: number; endMinutes: number },
  existingReservations: Array<Pick<RoomReservation, 'roomId' | 'date' | 'startMinutes' | 'endMinutes' | 'status' | 'publicLabel'>>,
): { overlaps: boolean; conflictLabel?: string } {
  for (const res of existingReservations) {
    if (res.status !== 'approved') continue;
    if (res.roomId !== candidate.roomId || res.date !== candidate.date) continue;
    if (intervalsOverlap(candidate.startMinutes, candidate.endMinutes, res.startMinutes, res.endMinutes)) {
      return { overlaps: true, conflictLabel: res.publicLabel };
    }
  }
  return { overlaps: false };
}
