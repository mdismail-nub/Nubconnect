# Security Specification & Red-Team Payloads — NUB Connect

## 1. Data Invariants
1. **Privilege Escalation Prevention**: No user can assign themselves `admin` or `room_manager` role on `users/{uid}`, `admins/{uid}`, or `room_managers/{uid}`. Only an existing verified admin can promote/demote roles.
2. **PII Isolation**: Personal phone numbers and emails from advisor lists reside exclusively in `faculty_private/{facultyId}` (admin-only). Public `faculty/{facultyId}` only exposes `publicPhone` or `officialEmail` when `publicContactVisible == true` and `verificationStatus == 'verified'`.
3. **Verification Gate**: Unverified or conflicting academic events (`verificationStatus != 'verified'` or `isPublished == false`) and unverified imported records (`imported_records`) cannot be read by public users or students.
4. **Room Request Integrity**: Students can only create `room_requests` with `requesterUid == request.auth.uid`, `status == 'pending'`, valid `startMinutes < endMinutes`, and `expectedParticipants >= 1`. Students can only read their own `room_requests` and can only transition their own `pending` request to `cancelled`.
5. **Reservation Authority & Audit Immutability**: Only `isAdmin()` or `isRoomManager()` can create/update `room_reservations` and `room_day_locks`. `audit_logs` is append-only (updates and deletes are permanently denied).
6. **Email Verification Gate**: All authenticated mutations require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads
1. Student attempts to create `users/{uid}` with `role: "admin"` -> **DENIED**.
2. Student attempts to update `users/{uid}` adding `role: "room_manager"` -> **DENIED**.
3. Unverified email user (`email_verified: false`) attempts to spoof admin email `ismailtonmoy478@gmail.com` -> **DENIED**.
4. Public user attempts `get` or `list` on `faculty_private` -> **DENIED**.
5. Public user attempts `list` on `imported_records` -> **DENIED**.
6. Public user attempts `list` on `academic_events` without `isPublished == true && verificationStatus == 'verified'` -> **DENIED**.
7. Student A attempts to `get` or `list` Student B's `room_requests` -> **DENIED**.
8. Student creates a `room_requests` document with `status: "approved"` directly -> **DENIED**.
9. Student creates a `room_requests` document with a ghost field `adminOverride: true` -> **DENIED**.
10. Student attempts to write directly to `room_reservations` or `room_day_locks` -> **DENIED**.
11. Student attempts to update `room_requests/{id}` from `rejected` back to `pending` -> **DENIED**.
12. Anyone attempts to `update` or `delete` an entry in `audit_logs` -> **DENIED**.
