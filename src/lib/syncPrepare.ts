/**
 * Pure preparation of seed documents for the admin "Re-Sync Source
 * Documents" write (syncSourceDocumentsToFirestore).
 *
 * Why this exists: firestore.rules require, on update,
 *   incoming().createdAt == existing().createdAt
 *   incoming().updatedAt == request.time
 * and every collection validator ends in keys().hasOnly([...]).
 * The old sync wrote createdAt: serverTimestamp() with merge:true for
 * every seed doc, so the first seed (all creates) worked but every
 * re-sync over existing docs was denied with "Missing or insufficient
 * permissions". Merge also cannot remove fields: a doc that gained
 * extra fields (e.g. from a real-file import) keeps them in the
 * post-merge incoming() and fails hasOnly even if we stop sending them.
 *
 * Rules applied here:
 * - Only fields in the collection's rules allowlist are ever written.
 * - New doc: createdAt + updatedAt = the supplied timestamp value.
 * - Existing doc, no disallowed fields: merge write, createdAt carried
 *   over unchanged from the existing doc, updatedAt = timestamp.
 *   Seed values win over existing values (this is how a wrong
 *   departmentId on spring-2027/sections gets corrected back to cse).
 * - Existing doc WITH disallowed fields: full replace (merge: false)
 *   so the extra fields are actually removed; allowed fields the seed
 *   does not provide (admin edits like faculty deskNumber/photoUrl or
 *   verified room capacity) are preserved from the existing doc.
 * - data_sources has no createdAt/updatedAt in its validator; it uses
 *   importedAt instead.
 *
 * The timestamp is passed in (serverTimestamp() in production, a plain
 * sentinel in tests) so this stays testable without Firestore.
 */

export type SyncDocData = Record<string, unknown>;

export interface PreparedSyncDoc {
  data: SyncDocData;
  /** false = full replace, needed to drop disallowed existing fields. */
  merge: boolean;
  isNew: boolean;
}

/** Mirrors the hasOnly lists in firestore.rules, per collection. */
export const SYNC_FIELD_ALLOWLISTS: Record<string, readonly string[]> = {
  data_sources: ['id', 'title', 'fileName', 'pageCount', 'importedAt', 'notes'],
  departments: ['id', 'code', 'name', 'shortName', 'status', 'isActive', 'description', 'headName', 'coordinatorName', 'createdAt', 'updatedAt'],
  semesters: ['id', 'departmentId', 'name', 'code', 'isCurrent', 'isPublished', 'routinePublished', 'lastUpdatedDisplay', 'sourceDocument', 'createdAt', 'updatedAt'],
  sections: ['id', 'departmentId', 'semesterId', 'label', 'isPublished', 'sourceDocument', 'createdAt', 'updatedAt'],
  courses: ['id', 'departmentId', 'semesterId', 'code', 'displayCode', 'title', 'credits', 'prerequisites', 'packageContext', 'packageSemesterLabel', 'packageGroupLabel', 'isLab', 'verificationStatus', 'sourceDocument', 'sourcePage', 'createdAt', 'updatedAt'],
  faculty: ['id', 'departmentId', 'fullName', 'initials', 'designation', 'officialEmail', 'publicPhone', 'deskNumber', 'photoUrl', 'publicContactVisible', 'advisorContext', 'idRange', 'verificationStatus', 'isActive', 'sourceDocument', 'sourcePage', 'createdAt', 'updatedAt'],
  faculty_private: ['facultyId', 'personalPhone', 'personalEmail', 'sourceDocument', 'sourcePage', 'createdAt', 'updatedAt'],
  rooms: ['id', 'roomNumber', 'building', 'roomType', 'verifiedCapacity', 'capacityVerified', 'availabilityConfirmed', 'departmentId', 'isActive', 'notes', 'sourceDocument', 'createdAt', 'updatedAt'],
  class_schedules: ['id', 'departmentId', 'semesterId', 'sectionId', 'sectionLabel', 'courseId', 'courseCode', 'courseTitle', 'isLab', 'facultyId', 'facultyInitials', 'facultyName', 'roomId', 'roomNumber', 'dayOfWeek', 'slotIndex', 'startTime', 'endTime', 'timeLabel', 'isPublished', 'verificationStatus', 'sourceDocument', 'sourcePage', 'notes', 'createdAt', 'updatedAt'],
  academic_events: ['id', 'departmentId', 'semesterId', 'title', 'category', 'startDate', 'endDate', 'dateDisplay', 'description', 'sourceContext', 'sourceDocument', 'sourcePage', 'hasConflict', 'conflictGroup', 'conflictNote', 'isPublished', 'verificationStatus', 'verifiedBy', 'verifiedAt', 'createdAt', 'updatedAt'],
  imported_records: ['id', 'sourceId', 'sourceDocument', 'sourcePage', 'recordType', 'context', 'targetCollection', 'targetId', 'originalValue', 'normalizedValue', 'verificationStatus', 'conflictDetails', 'reviewedBy', 'reviewedAt', 'createdAt', 'updatedAt'],
};

const TIMESTAMP_FIELDS = ['createdAt', 'updatedAt', 'importedAt'];

export function prepareSyncDoc(
  collection: string,
  seedData: SyncDocData,
  existing: SyncDocData | undefined,
  timestamp: unknown,
): PreparedSyncDoc {
  const allowlist = SYNC_FIELD_ALLOWLISTS[collection];
  if (!allowlist) throw new Error(`No sync allowlist for collection "${collection}"`);
  const allowed = new Set(allowlist);
  const isDataSource = collection === 'data_sources';

  // Seed fields only, allowlisted, defined, timestamps handled below.
  const seedFields: SyncDocData = {};
  for (const [key, value] of Object.entries(seedData)) {
    if (allowed.has(key) && value !== undefined && !TIMESTAMP_FIELDS.includes(key)) {
      seedFields[key] = value;
    }
  }

  if (!existing) {
    const data: SyncDocData = { ...seedFields };
    if (isDataSource) {
      data.importedAt = timestamp;
    } else {
      data.createdAt = timestamp;
      data.updatedAt = timestamp;
    }
    return { data, merge: true, isNew: true };
  }

  const hasDisallowedFields = Object.keys(existing).some((key) => !allowed.has(key));

  if (!hasDisallowedFields) {
    const data: SyncDocData = { ...seedFields };
    if (isDataSource) {
      data.importedAt = timestamp;
    } else {
      // Carry createdAt over unchanged; rules compare it to existing.
      if (existing.createdAt !== undefined) data.createdAt = existing.createdAt;
      data.updatedAt = timestamp;
    }
    return { data, merge: true, isNew: false };
  }

  // Full replace: start from allowed existing fields (preserving admin
  // edits the seed does not carry), overlay seed values, drop the rest.
  const data: SyncDocData = {};
  for (const [key, value] of Object.entries(existing)) {
    if (allowed.has(key) && value !== undefined && !TIMESTAMP_FIELDS.includes(key)) {
      data[key] = value;
    }
  }
  Object.assign(data, seedFields);
  if (isDataSource) {
    data.importedAt = timestamp;
  } else {
    data.createdAt = existing.createdAt !== undefined ? existing.createdAt : timestamp;
    data.updatedAt = timestamp;
  }
  return { data, merge: false, isNew: false };
}
