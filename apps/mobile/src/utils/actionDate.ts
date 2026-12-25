import { toIntlLocale } from '@budget/shared-utils';
import { fromDateInputValue } from './dateInput';

/** `YYYY-MM-DD`, alone or as the midnight-UTC timestamp a date-only column serialises to. */
const DATE_ONLY = /^(\d{4}-\d{2}-\d{2})(?:T00:00(?::00(?:\.0+)?)?Z)?$/;

/**
 * The date of an AI chat action, as the app's language writes it. A date-only value keeps its
 * calendar day in every timezone. Text that is not a date is returned as it came; no value is `null`.
 */
export function formatActionDate(value: unknown, appLocale: string): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const raw = value.trim();
  const day = DATE_ONLY.exec(raw)?.[1];
  // Noon, so a daylight-saving change at midnight cannot move the day.
  const date = day
    ? fromDateInputValue(day, new Date(2000, 0, 1, 12))
    : /^\d{4}-\d{2}-\d{2}T/.test(raw) ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString(toIntlLocale(appLocale), { day: 'numeric', month: 'short', year: 'numeric' });
}
