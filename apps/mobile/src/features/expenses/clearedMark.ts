/** Cleared (checked-with-the-bank) helpers, ABA-944. Pure: no store access. */
import type { Expense } from '@budget/shared-types';

type Row = Pick<Expense, 'id' | 'date' | 'isCleared' | 'isPlanned' | 'isDeleted'>;

const counts = (e: Row) => !e.isPlanned && !e.isDeleted;

export function clearedProgress(rows: Row[]): { checked: number; total: number } {
  let checked = 0;
  let total = 0;
  for (const e of rows) {
    if (!counts(e)) continue;
    total += 1;
    if (e.isCleared) checked += 1;
  }
  return { checked, total };
}

/** Ids of the unchecked rows; null when none. */
export function uncheckedIds(rows: Row[]): string[] | null {
  const open = rows.filter((e) => counts(e) && !e.isCleared);
  return open.length === 0 ? null : open.map((e) => e.id);
}
