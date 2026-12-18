# NUB Connect — Northern University Bangladesh

**Tagline:** Your University, One Platform.  
**Initial Release:** Department of Computer Science and Engineering (CSE), Spring 2027.

## Architecture & Folder Structure
- `src/types/academic.ts` — Shared TypeScript domain contracts (departments, semesters, courses, timetable sections, public/private faculty records, rooms, class schedules, academic events, room booking requests, atomic room day locks, verification records, audit logs).
- `src/data/*` — Verified structured records extracted from the Spring 2027 Registration Package and CSE Class Routine PDFs, keeping ID Holder-41 and Program ID Code 42 strictly separated.
- `src/lib/*` — Pure business logic and validation (`availability.ts`, `calendar.ts`, `faculty.ts`, `routine.ts`, `validation.ts`, `firebase.ts`) with automated tests in `src/lib/core.test.ts`.
- `src/services/firestoreService.ts` — Typed Firestore queries, atomic transactions (`room_day_locks`), audit logging, and one-click source synchronization.
- `src/pages/*` — Student modules (`HomePage`, `ClassRoutinePage`, `FacultyPage`, `AcademicCalendarPage`, `FreeRoomFinderPage`) and role-gated `AdminDashboardPage`.
- `firestore.rules` & `firebase-blueprint.json` — Deployed security rules enforcing role-based access control, PII isolation (`faculty_private`), immutable audit logs, and atomic overlap protection.

## Database Setup & Admin Bootstrap
1. Firestore configuration lives in `firebase-applet-config.json` and security rules live in `firestore.rules`.
2. Sign in via Google Authentication. The configured bootstrap administrator (`ismailtonmoy478@gmail.com`) or any UID present in `admins/{uid}` / `room_managers/{uid}` receives console privileges.
3. Open **Admin Console** and click **Sync Source Documents to Firestore** on first setup to populate all collections and verification queues in Firestore.

## Automated Tests & Build
```bash
npx tsx --test src/lib/core.test.ts
npm run lint
npm run build
```

## Items Requiring Human / Administrative Verification
1. **Conflicting Spring 2027 Commencement Dates**: ID Holder-41 (p. 3) specifies `09 January 2027` whereas Program ID Code 42 (p. 9) specifies `08 January 2027`. Both are held unpublished (`conflict_pending`) in **Admin Console -> Calendar & Conflicts**.
2. **Physical Room Capacities (37 Rooms)**: The Class Routine lists room numbers/labs without seating capacity. All rooms default to `"Availability not confirmed"` until verified in **Admin Console -> Rooms & Requests**.
3. **Unmapped Routine Faculty Acronyms**: 16 initials in the Class Routine (`MOF`, `MH`, `MLK`, `DAAM`, `DMA`, `SSS`, `TURAN`, `MRF`, `RUM`, `ATI`, `SDA`, `MMH`, `AAA`, `RHN`, `SMH`, `TBA`) do not appear in either Spring 2027 advisor directory and display initials only until verified.
4. **Incomplete Source Routine Entries**: `415 HUM1301 4C` (Saturday Slot 2, missing faculty), `415 TBA` (Tuesday Slot 6), and `318 COM 1202` (Wednesday Slot 2, missing section) are quarantined in **Admin Console -> Data Verification**.
5. **Advisor Phone/Email Privacy**: Personal contact numbers and emails from the advisor PDFs are stored in `faculty_private` and withheld from public view unless `publicContactVisible` is explicitly authorized per faculty record.
