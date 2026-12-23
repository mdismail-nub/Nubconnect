import type { UserRole } from '../types/academic';

/** The one and only super admin. No other account can ever be admin. */
export const BOOTSTRAP_ADMIN_EMAIL = 'mdismailpcc0@gmail.com';

export interface AuthIdentity {
  email?: string | null;
  emailVerified?: boolean | null;
}

export function isSuperAdmin(identity: AuthIdentity | null | undefined): boolean {
  return Boolean(
    identity?.emailVerified &&
      identity.email?.trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL,
  );
}

/**
 * Role resolution is identity-based only: the verified super-admin email is
 * admin; every other account is a student, whatever any stored profile or
 * legacy role document says.
 */
export function resolveUserRole(identity: AuthIdentity | null | undefined): UserRole {
  return isSuperAdmin(identity) ? 'admin' : 'student';
}
