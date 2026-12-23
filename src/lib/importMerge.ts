/**
 * Merge protection for admin file imports.
 *
 * When a semester/section document already exists, an import must never
 * move it to another department (or, for sections, another semester)
 * just because the parsed file context said so. A mis-parsed department
 * once flipped semester spring-2027 from cse to eee, which hid every
 * published section from the CSE homepage selection. Existing ownership
 * wins; a differing parsed value is reported as a warning instead.
 */
export interface OwnershipProtection {
  data: Record<string, unknown>;
  warnings: string[];
}

const PROTECTED_FIELDS: Record<string, string[]> = {
  semesters: ['departmentId'],
  sections: ['departmentId', 'semesterId'],
};

export function preserveExistingOwnership(
  collection: string,
  id: string,
  data: Record<string, unknown>,
  existing: Record<string, unknown> | undefined,
): OwnershipProtection {
  const warnings: string[] = [];
  if (!existing) return { data, warnings };
  const out = { ...data };
  for (const field of PROTECTED_FIELDS[collection] ?? []) {
    const existingValue = existing[field];
    const parsedValue = out[field];
    if (typeof existingValue === 'string' && existingValue && parsedValue !== existingValue) {
      warnings.push(
        `${collection}/${id}: file said ${field} "${String(parsedValue)}" but the existing value "${existingValue}" was kept. Change it manually in the Admin Console if the move is intended.`,
      );
      out[field] = existingValue;
    }
  }
  return { data: out, warnings };
}
