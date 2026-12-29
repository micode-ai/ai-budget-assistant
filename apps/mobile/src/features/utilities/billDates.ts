import { getIntlLocale } from '@/i18n';
import { fromDateInputValue } from '@/utils/dateInput';

/** A `YYYY-MM-DD` calendar day as a local Date at noon, clear of any timezone or DST shift. */
export function parseDay(day: string): Date {
  const noon = new Date();
  noon.setHours(12, 0, 0, 0);
  return fromDateInputValue(day, noon) ?? noon;
}

export function formatDay(day: string): string {
  return parseDay(day).toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
}
