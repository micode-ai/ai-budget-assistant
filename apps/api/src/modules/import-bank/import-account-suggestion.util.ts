import type { ImportRow } from '@budget/shared-types';
import { expensePayee } from '../anomaly/anomaly-helpers.util';
import { normalizeMerchantPL } from './merchants/merchants-pl';

type Kind = 'expense' | 'income';

export interface HistoryRow {
  kind: Kind;
  accountId: string;
  userId: string;
  merchant: string | null;
  description: string | null;
  categoryId: string | null;
  isPrivate?: boolean;
}

/** The account is decided by the user's latest records of a payee, so a changed habit is picked up soon. */
const ACCOUNT_SAMPLE = 5;
const CATEGORY_SAMPLE = 10;
const MIN_SHARE = 0.6;
const MIN_KEY_LENGTH = 3;

/** One key for a payee however it was captured: statement line, receipt or typed by hand. */
export function payeeKey(e: { merchant?: string | null; description?: string | null; currencyCode?: string }): string {
  const text = e.merchant?.trim() || e.description?.trim() || '';
  // The Polish brand map matches substrings ("Bernardino" holds "Dino").
  const name = e.currencyCode === 'BRL' ? text : normalizeMerchantPL(text) ?? '';
  const key = expensePayee({ merchant: name });
  return key.length >= MIN_KEY_LENGTH ? key : '';
}

export interface HistoryIndex {
  /** kind|payee → accounts of the user's own records, newest first. */
  accounts: Map<string, string[]>;
  /** account|kind|payee → categories of any member's records, newest first. */
  categories: Map<string, string[]>;
}

/** `rows` must come newest first. */
export function buildHistoryIndex(rows: HistoryRow[], userId: string): HistoryIndex {
  const index: HistoryIndex = { accounts: new Map(), categories: new Map() };
  const push = (map: Map<string, string[]>, key: string, value: string, limit: number) => {
    const list = map.get(key);
    if (!list) map.set(key, [value]);
    else if (list.length < limit) list.push(value);
  };
  for (const r of rows) {
    const own = r.userId === userId;
    if (r.isPrivate && !own) continue;
    const key = payeeKey(r);
    if (!key) continue;
    if (own) push(index.accounts, `${r.kind}|${key}`, r.accountId, ACCOUNT_SAMPLE);
    if (r.categoryId) push(index.categories, `${r.accountId}|${r.kind}|${key}`, r.categoryId, CATEGORY_SAMPLE);
  }
  return index;
}

function mostFrequent(values: string[] | undefined): { value: string; share: number } | null {
  if (!values?.length) return null;
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  // The first of equals is the newest one.
  const [value, count] = [...counts].reduce((best, c) => (c[1] > best[1] ? c : best));
  return { value, share: count / values.length };
}

/** The account that clearly dominates, or null: a payee used in several accounts stays where it is. */
export function suggestAccount(index: HistoryIndex, kind: ImportRow['kind'], key: string): string | null {
  const top = key ? mostFrequent(index.accounts.get(`${kind}|${key}`)) : null;
  return top && top.share >= MIN_SHARE ? top.value : null;
}

export function suggestCategory(index: HistoryIndex, accountId: string, kind: Kind, key: string): string | null {
  return key ? mostFrequent(index.categories.get(`${accountId}|${kind}|${key}`))?.value ?? null : null;
}
