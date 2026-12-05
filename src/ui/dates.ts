// Dates are passed around as YYYY-MM-DD strings in Europe/Kyiv, never as Date objects,
// so a day can't shift because of the server's timezone.

const TIME_ZONE = 'Europe/Kyiv';
const LOCALE = 'uk-UA';

const isoDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const clock = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const utcClock = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const longDate = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const shortDate = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
});
const weekday = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short' });

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A calendar date at noon UTC, which formats to the same day in any timezone. */
function toUtcNoon(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = toUtcNoon(value);
  // Impossible dates either fail to parse or roll over (Feb 30 -> Mar 2)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function todayKyiv(now = new Date()): string {
  return isoDay.format(now);
}

export function addDays(date: string, days: number): string {
  const d = toUtcNoon(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** `count` consecutive dates in ascending order, ending at `endDate`. */
export function dateRange(endDate: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(endDate, i - (count - 1)));
}

/** "Субота, 5 грудня 2026" */
export function formatLongDate(date: string): string {
  const parts = Object.fromEntries(
    longDate.formatToParts(toUtcNoon(date)).map((p) => [p.type, p.value]),
  );
  return `${capitalize(parts.weekday ?? '')}, ${parts.day} ${parts.month} ${parts.year}`;
}

/** "5 грудня" */
export function formatShortDate(date: string): string {
  return shortDate.format(toUtcNoon(date));
}

/** "Сб" */
export function formatWeekday(date: string): string {
  return capitalize(weekday.format(toUtcNoon(date)));
}

/** "18:05" in Kyiv time */
export function formatClock(now = new Date()): string {
  return clock.format(now);
}

/** Garmin's "local" timestamps are epoch ms already shifted by the UTC offset. */
export function formatGarminLocalClock(epochMs: number): string {
  return utcClock.format(new Date(epochMs));
}
