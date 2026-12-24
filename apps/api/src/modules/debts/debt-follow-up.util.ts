/** Days overdue on which a repeat reminder follows the day-after one; nothing is sent after the last. */
export const FOLLOW_UP_OVERDUE_DAYS = [7, 30] as const;

const MAX_SNOOZE_DAYS = 365;
const DAY_MS = 86_400_000;

/** UTC midnight of `now`'s day shifted by `days` — the shape a `@db.Date` column compares with. */
export function utcDay(now: Date, days = 0): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days));
}

/** `YYYY-MM-DD` -> Date. Throws RangeError unless it is a real day after today and within a year. */
export function parseSnoozeDate(input: string, now: Date = new Date()): Date {
  const date = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input) {
    throw new RangeError('snoozedUntil is not a real date');
  }
  const ahead = (date.getTime() - utcDay(now).getTime()) / DAY_MS;
  if (ahead < 1) throw new RangeError('snoozedUntil must be after today');
  if (ahead > MAX_SNOOZE_DAYS) throw new RangeError(`snoozedUntil must be within ${MAX_SNOOZE_DAYS} days`);
  return date;
}
