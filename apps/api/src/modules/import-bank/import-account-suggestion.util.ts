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
 * Where to look a payee up, best match first. A statement adds a branch or a city to the name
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

function find(map: Map<string, string[]>, scope: string, key: string): string[] | undefined {
  if (!key) return undefined;
  for (const k of lookupKeys(key)) {
    const list = map.get(`${scope}|${k}`);
    if (list) return list;
  }
  return undefined;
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
    for (const k of indexKeys(key)) {
      if (own) push(index.accounts, `${r.kind}|${k}`, r.accountId, ACCOUNT_SAMPLE);
      if (r.categoryId) push(index.categories, `${r.accountId}|${r.kind}|${k}`, r.categoryId, CATEGORY_SAMPLE);
    }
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
  const top = mostFrequent(find(index.accounts, kind, key));
  return top && top.share >= MIN_SHARE ? top.value : null;
}

export function suggestCategory(index: HistoryIndex, accountId: string, kind: Kind, key: string): string | null {
  return mostFrequent(find(index.categories, `${accountId}|${kind}`, key))?.value ?? null;
}
