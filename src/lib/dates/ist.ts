import { DEFAULT_TIMEZONE } from "@/types/domain";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a calendar-only YYYY-MM-DD string and verifies it represents a real calendar date.
 */
export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Formats a Date or ISO timestamp into the organization's timezone (default Asia/Kolkata).
 */
export function formatDateTimeInZone(
  input: Date | string,
  timeZone = DEFAULT_TIMEZONE,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  },
): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    ...options,
  }).format(date);
}

/**
 * Returns today's YYYY-MM-DD date string in the specified timezone.
 */
export function getTodayIsoDate(timeZone = DEFAULT_TIMEZONE, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether an unpaid due date has passed relative to reference timestamp `now`.
 */
export function isPastDue(dueAtIso: string | undefined, now = new Date()): boolean {
  if (!dueAtIso) return false;
  const dueMs = Date.parse(dueAtIso);
  if (Number.isNaN(dueMs)) return false;
  return dueMs < now.getTime();
}
