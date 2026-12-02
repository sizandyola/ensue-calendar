/** Helpers shared by every picker's validity object (`{ valid, …error keys }`). */

export type ValidityFlags = { valid: boolean } & Partial<Record<string, true>>;

/** Same keys set to true (and same `valid`)? */
export function sameFlags(a: ValidityFlags, b: ValidityFlags): boolean {
  if (a.valid !== b.valid) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if (k !== "valid" && !!a[k] !== !!b[k]) return false;
  return true;
}
