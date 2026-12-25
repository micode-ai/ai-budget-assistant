import { createHash } from 'crypto';
import { financialMonth } from '../../common/utils/financial-month';

export const CLOSE_OUT_PUSH_DAYS_LEFT = 2;

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The account's current financial period and the whole days from `now` to its last day. */
export function closeOutPeriod(now: Date, anchorDay: number | null): { start: Date; end: Date; daysLeft: number } {
  const { start, end } = financialMonth(now, anchorDay);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  return { start, end, daysLeft: Math.round((lastDay.getTime() - today.getTime()) / 86_400_000) };
}

/** Identity of a group of identical records. A record added later makes a new group, so it is asked about again. */
export function duplicateGroupKey(expenseIds: string[]): string {
  return `closeout-dup:${createHash('sha256').update([...expenseIds].sort().join(',')).digest('hex').slice(0, 32)}`;
}
