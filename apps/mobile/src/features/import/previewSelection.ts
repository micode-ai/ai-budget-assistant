import type { ImportRow } from '@budget/shared-types';
import { isRecordedIn, type RowTargets } from './accountSplit';

/**
 * The initial/re-seeded default: every row checked, except those its account already has and those the
 * statement marks as not spend of their own (`skipReason`), which the user may tick by hand.
 */
export function seedSelected(rows: ImportRow[], targets: RowTargets = new Map()): Set<number> {
  return new Set(
    rows.filter((r) => !isRecordedIn(r, targets.get(r.idx)?.accountId) && !r.skipReason).map((r) => r.idx),
  );
}

/** Flip one row's checkbox; returns a new Set. */
export function toggleSelected(prev: Set<number>, idx: number): Set<number> {
  const next = new Set(prev);
  if (next.has(idx)) next.delete(idx);
  else next.add(idx);
  return next;
}

/** Tick a row; returns the same Set when it is already ticked. */
export function ensureSelected(prev: Set<number>, idx: number): Set<number> {
  return prev.has(idx) ? prev : new Set(prev).add(idx);
}

/** Untick a row; returns a new Set. */
export function deselect(prev: Set<number>, idx: number): Set<number> {
  const next = new Set(prev);
  next.delete(idx);
  return next;
}

/** The rows the commit sends: ticked and not already imported. */
export function rowsToCommit(rows: ImportRow[], selected: Set<number>): ImportRow[] {
  return rows.filter((r) => selected.has(r.idx) && !r.alreadyImported);
}
