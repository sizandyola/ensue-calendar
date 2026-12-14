/**
 * ISO strings for attributes (PRD SH-4): dates in attributes are ISO strings, properties are `Date`.
 * Date-only and zone-less values are read as **local** time, unlike `new Date("2026-01-01")` (UTC).
 */
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/** Parse `YYYY-MM-DD`, `YYYY-MM-DDTHH:mm[:ss[.sss]]` (local) or the same with `Z`/offset (absolute). */
export function parseISODate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = ISO_RE.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h = "0", mi = "0", s = "0", ms = "0", zone] = m;
  if (zone) {
    const date = new Date(value.trim());
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(+y, +mo - 1, +d, +h, +mi, +s, +ms.padEnd(3, "0"));
  if (date.getFullYear() !== +y || date.getMonth() !== +mo - 1 || date.getDate() !== +d) return null;
  if (+h > 23 || +mi > 59 || +s > 59) return null;
  return date;
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** `YYYY-MM-DD` of the local calendar day. */
export function toISODateString(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `YYYY-MM-DDTHH:mm:ss` in local time, without a zone. */
export function toISOLocalString(date: Date): string {
  return `${toISODateString(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// Leading `YYYY-MM-DD`, e.g. .NET/Azure `2026-05-01T00:00:00.0000000` (7 fraction digits, rejected by ISO_RE).
const ISO_PREFIX_RE = /^\d{4}-\d{2}-\d{2}/;

/**
 * Coerce a form/API value to a `Date` for display: a valid `Date` as is, an ISO string via `parseISODate`
 * (falling back to the platform parser for other ISO-like strings), or epoch milliseconds. Anything else → `null`.
 * Used by framework wrappers' `writeValue`, so a model holding API strings still shows its date.
 */
export function toDateValue(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === "number") {
    const date = new Date(value);
    return Number.isFinite(value) && !Number.isNaN(date.getTime()) ? date : null;
  }
  if (typeof value === "string") {
    const iso = parseISODate(value);
    if (iso || !ISO_PREFIX_RE.test(value.trim())) return iso;
    const date = new Date(value.trim());
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}
