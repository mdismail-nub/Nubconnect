import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, DoorOpen, HelpCircle, Users, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  evaluateRoomAvailability,
  validateAvailabilitySearch,
  type RoomAvailabilityResult,
} from '../lib/availability';
import { timeToMinutes } from '../lib/validation';
import { cancelOwnRoomRequest, submitRoomRequest } from '../services/firestoreService';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Badge,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  Skeleton,
} from '../components/ui/primitives';

function getTomorrowIso(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 1);
  return dt.toISOString().slice(0, 10);
}

export function FreeRoomFinderPage() {
  const {
    bundle,
    loadingBundle,
    bundleError,
    refreshBundle,
    firebaseUser,
    userProfile,
    signIn,
    myRoomRequests,
    refreshMyRequests,
  } = useApp();

  const [date, setDate] = useState<string>(getTomorrowIso());
  const [startTime, setStartTime] = useState<string>('11:00');
  const [endTime, setEndTime] = useState<string>('12:20');
  const [expectedParticipants, setExpectedParticipants] = useState<string>('30');
  const [purpose, setPurpose] = useState<string>('');
  const [roomTypeFilter, setRoomTypeFilter] = useState<string>('all');

  const [searchValidationError, setSearchValidationError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [requestFeedback, setRequestFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [submittingRoomId, setSubmittingRoomId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);

  const parsedParticipants = Number(expectedParticipants);

  const searchResults: RoomAvailabilityResult[] = useMemo(() => {
    if (!bundle || !hasSearched) return [];
    const check = validateAvailabilitySearch({
      date,
      startTime,
      endTime,
      expectedParticipants: parsedParticipants,
    });
    if (!check.valid) return [];

    return bundle.rooms
      .filter((r) => roomTypeFilter === 'all' || r.roomType === roomTypeFilter)
      .map((room) =>
        evaluateRoomAvailability(
          room,
          {
            date,
            startTime,
            endTime,
            expectedParticipants: parsedParticipants,
          },
          bundle.schedules,
          bundle.reservations,
        ),
      )
      .sort((a, b) => {
        const rank = {
          available: 0,
          availability_not_confirmed: 1,
          capacity_exceeded: 2,
          occupied: 3,
        };
        return rank[a.status] - rank[b.status] || a.room.roomNumber.localeCompare(b.room.roomNumber);
      });
  }, [bundle, hasSearched, date, startTime, endTime, parsedParticipants, roomTypeFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setRequestFeedback(null);
    const check = validateAvailabilitySearch({
      date,
      startTime,
      endTime,
      expectedParticipants: parsedParticipants,
    });
    if (!check.valid) {
      setSearchValidationError(check.error ?? 'Invalid search parameters.');
      setHasSearched(false);
      return;
    }
    setSearchValidationError(null);
    setHasSearched(true);
  };

  const handleRequestRoom = async (result: RoomAvailabilityResult) => {
    setRequestFeedback(null);
    if (!firebaseUser) {
      await signIn();
      return;
    }
    if (purpose.trim().length < 3) {
      setRequestFeedback({
        type: 'err',
        text: 'Please enter a valid purpose (at least 3 characters) before submitting a request.',
      });
      return;
    }
    const check = validateAvailabilitySearch({
      date,
      startTime,
      endTime,
      expectedParticipants: parsedParticipants,
    });
    if (!check.valid) {
      setRequestFeedback({ type: 'err', text: check.error ?? 'Invalid booking range.' });
      return;
    }
    if (result.status !== 'available') {
      setRequestFeedback({
        type: 'err',
        text: 'Only rooms with confirmed availability can be requested.',
      });
      return;
    }
    if (!bundle?.isFirestoreSeeded) {
      setRequestFeedback({
        type: 'err',
        text: 'Firestore room catalog is not initialized yet. An administrator must sync source documents in the Admin Console before submitting bookings.',
      });
      return;
    }

    setSubmittingRoomId(result.room.id);
    try {
      await submitRoomRequest({
        requesterUid: firebaseUser.uid,
        requesterName: userProfile?.displayName || firebaseUser.displayName || 'Student',
        requesterEmail: firebaseUser.email ?? '',
        roomId: result.room.id,
        roomNumber: result.room.roomNumber,
        date,
        startTime,
        endTime,
        startMinutes: timeToMinutes(startTime),
        endMinutes: timeToMinutes(endTime),
        expectedParticipants: parsedParticipants,
        purpose: purpose.trim(),
      });
      await refreshMyRequests();
      setRequestFeedback({
        type: 'ok',
        text: `Room ${result.room.roomNumber} request submitted with pending status for manager approval.`,
      });
    } catch (err) {
      setRequestFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit room request.',
      });
    } finally {
      setSubmittingRoomId(null);
    }
  };

  const handleCancelRequest = async (reqId: string) => {
    setCancellingId(reqId);
    setCancelTarget(null);
    try {
      await cancelOwnRoomRequest(reqId);
      await refreshMyRequests();
    } catch (err) {
      setRequestFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to cancel request.',
      });
    } finally {
      setCancellingId(null);
    }
  };

  if (loadingBundle) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    );
  }

  if (bundleError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Unable to load room directory</CardTitle>
          <CardDescription>{bundleError}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => void refreshBundle()}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <div className="page-heading">
        <p className="section-label">Campus Spaces</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
          Free Room Finder
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Availability is computed against both the CSE class routine and authoritative room
          reservations. Rooms without verified capacity or administrative confirmation show
          &ldquo;Availability not confirmed&rdquo;.
        </p>
      </div>

      {/* Search Form */}
      <Card>
        <CardHeader className="pb-4 border-b border-slate-100">
          <CardTitle>Search Confirmed Room Availability</CardTitle>
          <CardDescription>
            Enter date, time window, participant count, and booking purpose
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="room-date">Date</Label>
                <Input
                  id="room-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="room-start">Start Time</Label>
                <Input
                  id="room-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="room-end">End Time</Label>
                <Input
                  id="room-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="room-participants">Expected Participants</Label>
                <Input
                  id="room-participants"
                  type="number"
                  min={1}
                  max={500}
                  value={expectedParticipants}
                  onChange={(e) => setExpectedParticipants(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="room-type-filter">Room Type</Label>
                <NativeSelect
                  id="room-type-filter"
                  value={roomTypeFilter}
                  onChange={(e) => setRoomTypeFilter(e.target.value)}
                >
                  <option value="all">All Rooms & Labs</option>
                  <option value="Classroom">Classroom</option>
                  <option value="Computer Lab">Computer Lab</option>
                  <option value="EEE Lab">EEE Lab</option>
                  <option value="Physics Lab">Physics Lab</option>
                  <option value="Other">Other</option>
                </NativeSelect>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="room-purpose">Purpose of Using Room</Label>
                <Input
                  id="room-purpose"
                  placeholder="e.g. CSE3230 Project Sprint Review, Thesis Group Meeting"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                />
              </div>
              <Button type="submit" size="lg" variant="success" className="w-full shrink-0 sm:w-auto">Check Availability</Button>
            </div>

            {searchValidationError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {searchValidationError}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {requestFeedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            requestFeedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {requestFeedback.text}
        </div>
      )}

      {/* Search Results */}
      {hasSearched && !searchValidationError && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Room Availability Results ({searchResults.length})
            </h2>
            <span className="rounded-full bg-blue-100 px-3.5 py-1.5 text-[13px] font-bold tabular-nums text-blue-800">
              {date}, {startTime} - {endTime}, {parsedParticipants} participants
            </span>
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Availability summary">
            <Badge variant="success" className="px-3.5 py-1.5 text-sm">
              {searchResults.filter((r) => r.status === 'available').length} Available
            </Badge>
            <Badge variant="danger" className="px-3.5 py-1.5 text-sm">
              {searchResults.filter((r) => r.status === 'occupied' || r.status === 'capacity_exceeded').length} Occupied / Full
            </Badge>
            <Badge variant="warning" className="px-3.5 py-1.5 text-sm">
              {searchResults.filter((r) => r.status === 'availability_not_confirmed').length} Availability Not Confirmed
            </Badge>
          </div>

          {searchResults.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>No rooms match your filter</CardTitle>
                <CardDescription>Try selecting &ldquo;All Rooms &amp; Labs&rdquo;.</CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {searchResults.map((res) => {
                const statusMeta = {
                  available: {
                    label: 'Available',
                    icon: CheckCircle2,
                    cls: 'text-emerald-700',
                    cardCls: 'border-emerald-400 bg-emerald-50/60 ring-1 ring-emerald-300',
                  },
                  occupied: {
                    label: 'Occupied',
                    icon: XCircle,
                    cls: 'text-red-700',
                    cardCls: 'border-slate-200 bg-white',
                  },
                  capacity_exceeded: {
                    label: 'Capacity Exceeded',
                    icon: XCircle,
                    cls: 'text-red-700',
                    cardCls: 'border-slate-200 bg-white',
                  },
                  availability_not_confirmed: {
                    label: 'Availability Not Confirmed',
                    icon: HelpCircle,
                    cls: 'text-amber-700',
                    cardCls: 'border-slate-200 bg-slate-50/50',
                  },
                }[res.status];

                const StatusIcon = statusMeta.icon;

                return (
                  <Card key={res.room.id} className={`flex flex-col justify-between ${statusMeta.cardCls}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-2xl font-extrabold tracking-tight">
                            Room {res.room.roomNumber}
                          </CardTitle>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {res.room.roomType}, {res.room.building ?? 'Building — Coming Soon'}
                          </div>
                        </div>
                        <Badge
                          variant={
                            res.status === 'available'
                              ? 'success'
                              : res.status === 'availability_not_confirmed'
                                ? 'warning'
                                : 'danger'
                          }
                          className="shrink-0 px-3 py-1.5 text-[13px]"
                        >
                          <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          {statusMeta.label}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3 text-xs text-slate-600">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span className="text-slate-500">Capacity:</span>{' '}
                          <span className="font-medium text-slate-900 tabular-nums">
                            {res.room.capacityVerified && res.room.verifiedCapacity
                              ? `${res.room.verifiedCapacity} seats (verified)`
                              : 'Coming Soon'}
                          </span>
                        </div>
                        <div className="text-slate-700">{res.reason}</div>
                        {res.conflictingItems.filter((c) => Boolean(c.timeRange)).length > 0 && (
                          <ul className="pt-1 space-y-0.5 text-slate-500">
                            {res.conflictingItems
                              .filter((c) => Boolean(c.timeRange))
                              .map((c, idx) => (
                                <li key={idx}>
                                  • {c.label} ({c.timeRange})
                                </li>
                              ))}
                          </ul>
                        )}
                      </div>

                      {res.status === 'available' && (
                        <Button
                          className="w-full text-[15px]"
                          disabled={submittingRoomId === res.room.id}
                          onClick={() => void handleRequestRoom(res)}
                        >
                          {!firebaseUser
                            ? 'Sign In to Request Room'
                            : submittingRoomId === res.room.id
                              ? 'Submitting Request...'
                              : 'Request Room Booking'}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* My Room Requests Section */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">My Room Requests</h2>
        {!firebaseUser ? (
          <Card>
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-sm text-slate-600">
                Sign in with Google to submit room requests and monitor approval status.
              </div>
              <Button className="shrink-0 px-6" onClick={() => void signIn()}>
                Sign In with Google
              </Button>
            </CardContent>
          </Card>
        ) : myRoomRequests.length === 0 ? (
          <Card>
            <CardContent className="p-5 text-sm text-slate-500 flex items-center gap-2">
              <DoorOpen className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>You have not submitted any room booking requests yet.</span>
            </CardContent>
          </Card>
        ) : (
          <div className="overflow-x-auto rounded-3xl border border-slate-100 bg-white shadow-soft">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Participants</th>
                  <th className="py-3 px-4">Purpose</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myRoomRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="py-3 px-4 font-mono font-medium text-slate-900">
                      {req.roomNumber}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                      {req.date}, {req.startTime} - {req.endTime}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      {req.expectedParticipants}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 max-w-xs">
                      <div>{req.purpose}</div>
                      {req.reviewerNotes && (
                        <div className="text-slate-500 mt-0.5">Note: {req.reviewerNotes}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-[13px] font-bold capitalize ${
                          req.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'rejected' || req.status === 'cancelled'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {req.status === 'pending' && (
                          <Clock className="inline h-3.5 w-3.5 mr-1 -mt-0.5" aria-hidden="true" />
                        )}
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {req.status === 'pending' && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={cancellingId === req.id}
                          onClick={() => setCancelTarget(req.id)}
                        >
                          {cancellingId === req.id ? 'Cancelling...' : 'Cancel'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Room Request?</DialogTitle>
            <DialogDescription>
              This will withdraw your pending booking request. You can submit a new request later.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep Request
            </Button>
            <Button
              variant="destructive"
              disabled={Boolean(cancellingId)}
              onClick={() => cancelTarget && void handleCancelRequest(cancelTarget)}
            >
              {cancellingId ? 'Cancelling…' : 'Cancel Request'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
