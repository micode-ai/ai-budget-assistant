import { toDateInputValue } from '../../utils/dateInput';

export const SNOOZE_PRESETS = [
  { days: 3, labelKey: 'debt.snooze3Days' },
  { days: 7, labelKey: 'debt.snooze1Week' },
  { days: 30, labelKey: 'debt.snooze1Month' },
] as const;

/** The `YYYY-MM-DD` that many calendar days after `now`, in the user's own calendar. */
export function snoozeDate(days: number, now: Date = new Date()): string {
  return toDateInputValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
}

/** The stored snooze date while it is still ahead (or today), else null. */
export function activeSnooze(snoozedUntil: string | null | undefined, now: Date = new Date()): string | null {
  return snoozedUntil && snoozedUntil >= toDateInputValue(now) ? snoozedUntil : null;
}
