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
/** Wide enough that one week of wine does not outvote a year of groceries at the same shop. */
const CATEGORY_SAMPLE = 50;
const MIN_SHARE = 0.6;
const MIN_KEY_LENGTH = 3;
/** A shorter name must match as a whole, not as the start of a longer one. */
const MIN_PREFIX_LENGTH = 4;
const MIN_EXACT_RECORDS = 3;
/** From this many records a clear majority says more than a rule learned from one correction. */
const MIN_CATEGORY_RECORDS = 5;

/** One key for a payee however it was captured: statement line, receipt or typed by hand. */
export function payeeKey(e: { merchant?: string | null; description?: string | null; currencyCode?: string }): string {
  const text = e.merchant?.trim() || e.description?.trim() || '';
  // The Polish brand map matches substrings ("Bernardino" holds "Dino").
  const name = e.currencyCode === 'BRL' ? text : normalizeMerchantPL(text) ?? '';
  const key = expensePayee({ merchant: name })
    // mBank card lines: "CASTORAMA /GDANSK DATA TRANSAKCJI: 2026-12-24".
    .replace(/\s+data transakcji.*$/, '')
    .replace(/\s+\/.*$/, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return key.length >= MIN_KEY_LENGTH ? key : '';
}

const firstWords = (key: string, count: number) => key.split(' ').slice(0, count).join(' ');

/** Where a record is filed: under its full name and, for a long name, under its opening words. */
function indexKeys(key: string): string[] {
  const words = key.split(' ').length;
  const keys = [key];
  for (let n = 2; n < words; n++) keys.push(`~${firstWords(key, n)}`);
  return keys;
}

/**
 * The names a payee may be recorded under. A statement adds a branch or a city to the name
 * ("castorama gdansk"), a receipt adds a legal form ("centrum budowlane delvar s c"). One shared
 * word is enough only when it is the whole recorded name.
 */
function lookupKeys(key: string): string[] {
  const words = key.split(' ').length;
  const keys = [key];
  for (let n = words; n >= 1; n--) {
    const start = firstWords(key, n);
    if (n < words && start.length >= MIN_PREFIX_LENGTH) keys.push(start);
    if (n >= 2) keys.push(`~${start}`);
  }
  return keys;
}

/** `at`: position in the history, so records found under different names keep their order. */
interface Entry {
  at: number;
  value: string;
}

/**
 * The newest records of a payee. Its exact name decides alone once it has a few records; below that
 * every similar name counts together, or one old "Castorama Gdansk III" would outvote ten "Castorama".
 */
function find(map: Map<string, Entry[]>, scope: string, key: string, sample: number): string[] {
  if (!key) return [];
  const exact = map.get(`${scope}|${key}`) ?? [];
  const found = new Map(exact.map((e) => [e.at, e.value]));
  if (exact.length < MIN_EXACT_RECORDS) {
    for (const k of lookupKeys(key)) for (const e of map.get(`${scope}|${k}`) ?? []) found.set(e.at, e.value);
  }
  return [...found].sort((a, b) => a[0] - b[0]).slice(0, sample).map(([, value]) => value);
}

export interface HistoryIndex {
  /** kind|payee → accounts of the user's own records, newest first. */
  accounts: Map<string, Entry[]>;
  /** account|kind|payee → categories of any member's records, newest first. */
  categories: Map<string, Entry[]>;
}

/** `rows` must come newest first. */
export function buildHistoryIndex(rows: HistoryRow[], userId: string): HistoryIndex {
  const index: HistoryIndex = { accounts: new Map(), categories: new Map() };
  const push = (map: Map<string, Entry[]>, key: string, entry: Entry, limit: number) => {
    const list = map.get(key);
    if (!list) map.set(key, [entry]);
    else if (list.length < limit) list.push(entry);
  };
  for (const [at, r] of rows.entries()) {
    const own = r.userId === userId;
    if (r.isPrivate && !own) continue;
    const key = payeeKey(r);
    if (!key) continue;
    for (const k of indexKeys(key)) {
      if (own) push(index.accounts, `${r.kind}|${k}`, { at, value: r.accountId }, ACCOUNT_SAMPLE);
      if (r.categoryId) push(index.categories, `${r.accountId}|${r.kind}|${k}`, { at, value: r.categoryId }, CATEGORY_SAMPLE);
    }
  }
  return index;
}

function mostFrequent(values: string[]): { value: string; share: number } | null {
  if (values.length === 0) return null;
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  // The first of equals is the newest one.
  const [value, count] = [...counts].reduce((best, c) => (c[1] > best[1] ? c : best));
  return { value, share: count / values.length };
}

/** The account that clearly dominates, or null: a payee used in several accounts stays where it is. */
export function suggestAccount(index: HistoryIndex, kind: ImportRow['kind'], key: string): string | null {
  const top = mostFrequent(find(index.accounts, kind, key, ACCOUNT_SAMPLE));
  return top && top.share >= MIN_SHARE ? top.value : null;
}

/**
 * The usual category of a payee in one account. `rule` is the account's learned merchant rule: it is
 * rewritten by every single correction, so a clear majority of many records comes first.
 */
export function suggestCategory(
  index: HistoryIndex, accountId: string, kind: Kind, key: string, rule?: string,
): string | null {
  const values = find(index.categories, `${accountId}|${kind}`, key, CATEGORY_SAMPLE);
  const top = mostFrequent(values);
  if (top && values.length >= MIN_CATEGORY_RECORDS && top.share >= MIN_SHARE) return top.value;
  return rule ?? top?.value ?? null;
}
