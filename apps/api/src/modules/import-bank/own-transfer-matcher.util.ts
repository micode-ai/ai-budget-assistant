import type { OwnTransferSuggestion } from '@budget/shared-types';

/** Dates may differ by up to this many days (bank booking dates drift). */
export const TRANSFER_PAIR_WINDOW_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Phrases that raise confidence. Never required: most bank statements say only
 * "Przelew" or the other account's number.
 */
const KEYWORDS = [
  'przelew własny',
  'przelew wlasny',
  'przelew na własny',
  'przelew na wlasny',
  'między kontami',
  'miedzy kontami',
  'own account',
  'own transfer',
  'between own',
  'transfer between accounts',
  'eigenes konto',
  'eigene konten',
  'собственный счет',
  'между своими счетами',
];

export function hasOwnTransferKeyword(...texts: Array<string | null | undefined>): boolean {
  const hay = texts.filter(Boolean).join(' ').toLowerCase();
  return KEYWORDS.some((k) => hay.includes(k));
}

export interface MatcherRow {
  idx: number;
  kind: string;
  date: string;
  amount: number;
  currencyCode: string;
  description: string;
  alreadyImported: boolean;
}

export interface MatcherCandidate {
  id: string;
  /** `income` pairs with an `expense` row; `expense` pairs with an `income` row. */
  kind: 'expense' | 'income';
  accountId: string;
  accountName: string;
  date: Date;
  amount: number;
  currencyCode: string;
  description: string | null;
}

export const toCents = (n: number): number => Math.round(Number(n) * 100);

export function dayDistance(isoDate: string, d: Date): number {
  return Math.abs(Math.round((new Date(isoDate).getTime() - d.getTime()) / DAY_MS));
}

/**
 * Is `cand` a valid counterpart of `row`? Shared by the preview matcher and the
 * commit-time re-validation, so the two can never disagree about what pairs.
 */
export function isCounterpart(row: MatcherRow, cand: MatcherCandidate): boolean {
  if (row.alreadyImported) return false;
  if (row.kind !== 'expense' && row.kind !== 'income') return false;
  if (!(row.amount > 0)) return false;
  // Opposite sign: an outgoing row pairs with an incoming one and vice versa.
  if (row.kind === cand.kind) return false;
  if (row.currencyCode !== cand.currencyCode) return false;
  if (toCents(row.amount) !== toCents(cand.amount)) return false;
  return dayDistance(row.date, cand.date) <= TRANSFER_PAIR_WINDOW_DAYS;
}

/**
 * One-to-one greedy pairing: every (row, candidate) edge that passes
 * `isCounterpart` is ranked by date distance, then keyword hit, and taken if
 * both ends are still free. Pure, no I/O.
 */
export function matchOwnTransfers(
  rows: MatcherRow[],
  candidates: MatcherCandidate[],
): OwnTransferSuggestion[] {
  const edges: Array<{ row: MatcherRow; cand: MatcherCandidate; dist: number; keyword: boolean }> = [];
  for (const row of rows) {
    for (const cand of candidates) {
      if (!isCounterpart(row, cand)) continue;
      edges.push({
        row,
        cand,
        dist: dayDistance(row.date, cand.date),
        keyword: hasOwnTransferKeyword(row.description, cand.description),
      });
    }
  }
  edges.sort(
    (a, b) => a.dist - b.dist || Number(b.keyword) - Number(a.keyword) || a.row.idx - b.row.idx,
  );

  const usedRows = new Set<number>();
  const usedCands = new Set<string>();
  const out: OwnTransferSuggestion[] = [];
  for (const e of edges) {
    if (usedRows.has(e.row.idx) || usedCands.has(e.cand.id)) continue;
    usedRows.add(e.row.idx);
    usedCands.add(e.cand.id);
    out.push({
      rowIdx: e.row.idx,
      counterpart: {
        id: e.cand.id,
        kind: e.cand.kind,
        accountId: e.cand.accountId,
        accountName: e.cand.accountName,
        date: e.cand.date.toISOString().slice(0, 10),
        description: e.cand.description,
      },
      amount: e.row.amount,
      currencyCode: e.row.currencyCode,
      direction: e.row.kind === 'expense' ? 'out' : 'in',
      confidence: e.keyword || e.dist === 0 ? 'high' : 'medium',
      keywordMatch: e.keyword,
    });
  }
  return out.sort((a, b) => a.rowIdx - b.rowIdx);
}
