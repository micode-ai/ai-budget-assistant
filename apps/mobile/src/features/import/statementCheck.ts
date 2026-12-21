/** Pure helpers for ticking entries a bank statement confirms. */
import type { ImportRow } from '@budget/shared-types';

export interface StatementRange {
  /** ISO `YYYY-MM-DD`, inclusive. */
  from: string;
  to: string;
}

/**
 * Existing expenses this statement confirms. Empty once the user picked another currency than the
 * one the preview matched in: those matches no longer describe the rows being imported.
 */
export function confirmableIds(
  rows: ImportRow[],
  currencyOverride: string | null = null,
  assumedCurrency?: string,
): string[] {
  if (currencyOverride && currencyOverride !== assumedCurrency) return [];
  return rows.flatMap((r) => (r.alreadyImported && r.matchedExpenseId ? [r.matchedExpenseId] : []));
}

/** First and last day the statement mentions, or null for no rows. */
export function statementRange(rows: ImportRow[]): StatementRange | null {
  const days = rows.map((r) => r.date).filter(Boolean).sort();
  return days.length ? { from: days[0], to: days[days.length - 1] } : null;
}

/**
 * Whether an expense belongs in the "what the statement did not confirm" view: inside its dates,
 * and something a bank could show at all (not cash, not merely planned).
 */
export function isWithinStatement(
  e: { day: string; paymentMethod?: string | null; isPlanned?: boolean },
  range: StatementRange,
): boolean {
  return e.day >= range.from && e.day <= range.to && e.paymentMethod !== 'cash' && !e.isPlanned;
}
