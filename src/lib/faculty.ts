import type { FacultyPublic } from '../types/academic';

export function filterFacultyDirectory(
  facultyList: FacultyPublic[],
  options: {
    search?: string;
    departmentId?: string;
    includeUnverified?: boolean;
  },
): FacultyPublic[] {
  const q = (options.search ?? '').trim().toLowerCase();
  return facultyList
    .filter((f) => {
      if (!options.includeUnverified && (!f.isActive || f.verificationStatus !== 'verified')) {
        return false;
      }
      if (options.departmentId && options.departmentId !== 'all' && f.departmentId !== options.departmentId) {
        return false;
      }
      if (q) {
        const hay = `${f.fullName} ${f.initials} ${f.designation ?? ''} ${f.advisorContext}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => a.initials.localeCompare(b.initials) || a.fullName.localeCompare(b.fullName));
}

export function toPublicSafeFaculty(faculty: FacultyPublic): FacultyPublic {
  if (faculty.publicContactVisible) {
    return faculty;
  }
  // Contact details are public only when explicitly authorized.
  return {
    ...faculty,
    publicPhone: undefined,
    officialEmail: undefined,
  };
}
