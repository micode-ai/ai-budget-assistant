import type { ImportRow, OwnTransferPairDto, OwnTransferSuggestion } from '@budget/shared-types';

/**
 * Own-account transfer pairing in the import preview (ABA-902). Pure, so the
 * phone screen and the desktop section read the same rules and they can be
 * tested without rendering.
 *
 * A suggestion is only ever sent back to the server as an explicit
 * `transferPairs` entry; the server re-validates each one. The client decides
 * only which suggestions the user accepted.
 */

/**
 * The initial accepted set: every `high`-confidence suggestion is pre-accepted,
 * every `medium` one waits for the user. A suggestion on a row the server says
 * was already imported is never accepted (the server would refuse it anyway).
 */
export function seedAcceptedTransfers(
  suggestions: readonly OwnTransferSuggestion[],
  rows: readonly ImportRow[],
): Set<number> {
  const importable = new Set(rows.filter((r) => !r.alreadyImported).map((r) => r.idx));
  return new Set(
    suggestions.filter((s) => s.confidence === 'high' && importable.has(s.rowIdx)).map((s) => s.rowIdx),
  );
}

/**
 * The suggestions that will actually be committed as transfers: accepted AND
 * their row is still selected for import. A deselected row is not in the
 * commit payload, and the server refuses a pair whose row is missing.
 */
export function effectiveAcceptedRowIdxs(
  suggestions: readonly OwnTransferSuggestion[],
  accepted: ReadonlySet<number>,
  selected: ReadonlySet<number>,
): Set<number> {
  return new Set(
    suggestions.filter((s) => accepted.has(s.rowIdx) && selected.has(s.rowIdx)).map((s) => s.rowIdx),
  );
}

/** The commit body's `transferPairs`; `undefined` when there are none, so the payload is unchanged. */
export function buildTransferPairs(
  suggestions: readonly OwnTransferSuggestion[],
  accepted: ReadonlySet<number>,
  selected: ReadonlySet<number>,
): OwnTransferPairDto[] | undefined {
  const effective = effectiveAcceptedRowIdxs(suggestions, accepted, selected);
  const seen = new Set<number>();
  const pairs: OwnTransferPairDto[] = [];
  for (const s of suggestions) {
    if (!effective.has(s.rowIdx) || seen.has(s.rowIdx)) continue;
    seen.add(s.rowIdx);
    pairs.push({ rowIdx: s.rowIdx, counterpartId: s.counterpart.id });
  }
  return pairs.length > 0 ? pairs : undefined;
}

export interface ImportSelectionSummary {
  expenses: number;
  incomes: number;
  exchanges: number;
  transfers: number;
}

/**
 * What the selection will create: an accepted transfer row is counted as a
 * transfer and NOT as an expense or an income — it becomes one
 * `AccountTransfer`, never an Expense plus an Income.
 */
export function summarizeImportSelection(
  rows: readonly ImportRow[],
  selected: ReadonlySet<number>,
  transferRowIdxs: ReadonlySet<number>,
): ImportSelectionSummary {
  const summary: ImportSelectionSummary = { expenses: 0, incomes: 0, exchanges: 0, transfers: 0 };
  for (const r of rows) {
    if (r.alreadyImported || !selected.has(r.idx)) continue;
    if (transferRowIdxs.has(r.idx) && (r.kind === 'expense' || r.kind === 'income')) {
      summary.transfers += 1;
    } else if (r.kind === 'expense') {
      summary.expenses += 1;
    } else if (r.kind === 'income') {
      summary.incomes += 1;
    } else {
      summary.exchanges += 1;
    }
  }
  return summary;
}

/** Toggle helper: accept adds, ignore removes. Returns a new set. */
export function setTransferAccepted(accepted: ReadonlySet<number>, rowIdx: number, on: boolean): Set<number> {
  const next = new Set(accepted);
  if (on) next.add(rowIdx);
  else next.delete(rowIdx);
  return next;
}
