import type {
  MirrorPair,
  MirrorPairRow,
  OtherAccountMerchant,
  RecurringCandidate,
  SimilarCategoryPair,
  UnusedCategory,
} from '@budget/shared-types';
import { TRANSFER_PAIR_WINDOW_DAYS, toCents } from '../import-bank/own-transfer-matcher.util';
import { MONTHLY_GAP_MAX, MONTHLY_GAP_MIN } from '../../common/utils/cash-flow-dates';

const DAY_MS = 24 * 60 * 60 * 1000;
const isoDay = (d: Date): string => d.toISOString().slice(0, 10);
/** Difference in UTC calendar days (the same day `isoDay` reports), not rounded elapsed time. */
const utcDay = (d: Date): number => Math.floor(d.getTime() / DAY_MS);
const dayDiff = (a: Date, b: Date): number => utcDay(a) - utcDay(b);

const MIN_SHARED_MERCHANTS = 3;
const MIN_COVERAGE = 0.6;

/** Lower case, diacritics stripped, emoji and punctuation removed, whitespace collapsed. */
export function normalizeCategoryName(name: string): string {
  return (name ?? '')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Cat {
  id: string;
  name: string;
  type: string;
}
interface Row {
  categoryId: string;
  merchant: string | null;
  /** Number of rows this entry stands for (grouped input); defaults to 1. */
  count?: number;
}

interface Candidate {
  pair: SimilarCategoryPair;
  rank: number; // higher = stronger
}

export function findSimilarCategoryPairs(categories: Cat[], rows: Row[]): SimilarCategoryPair[] {
  const rowCount = new Map<string, number>();
  const merchants = new Map<string, Map<string, { n: number; display: string }>>();
  for (const r of rows) {
    const w = r.count ?? 1;
    rowCount.set(r.categoryId, (rowCount.get(r.categoryId) ?? 0) + w);
    const display = r.merchant?.trim();
    if (!display) continue;
    const key = display.toLowerCase();
    let m = merchants.get(r.categoryId);
    if (!m) merchants.set(r.categoryId, (m = new Map()));
    const e = m.get(key);
    if (e) e.n += w;
    else m.set(key, { n: w, display });
  }
  const count = (id: string) => rowCount.get(id) ?? 0;

  const candidates: Candidate[] = [];
  for (let i = 0; i < categories.length; i++) {
    for (let j = i + 1; j < categories.length; j++) {
      const a = categories[i];
      const b = categories[j];
      if (a.type !== b.type) continue;
      // smaller -> larger; tie broken by id so the result is deterministic
      const [small, large] = count(a.id) < count(b.id) || (count(a.id) === count(b.id) && a.id < b.id) ? [a, b] : [b, a];

      const na = normalizeCategoryName(a.name);
      if (na && na === normalizeCategoryName(b.name)) {
        candidates.push({
          pair: { sourceId: small.id, targetId: large.id, reason: 'sameName', sharedMerchants: [] },
          rank: Number.MAX_SAFE_INTEGER,
        });
        continue;
      }

      const ms = merchants.get(small.id);
      const ml = merchants.get(large.id);
      if (!ms || !ml) continue;
      const shared = [...ms.entries()].filter(([k]) => ml.has(k));
      if (shared.length < MIN_SHARED_MERCHANTS) continue;
      const smallRows = count(small.id);
      const coveredRows = shared.reduce((s, [, v]) => s + v.n, 0);
      if (smallRows === 0 || coveredRows / smallRows < MIN_COVERAGE) continue;
      const top = shared
        .map(([k, v]) => ({ display: v.display, n: v.n + (ml.get(k)?.n ?? 0) }))
        .sort((x, y) => y.n - x.n || x.display.localeCompare(y.display))
        .slice(0, 2)
        .map((x) => x.display);
      candidates.push({
        pair: { sourceId: small.id, targetId: large.id, reason: 'sharedMerchants', sharedMerchants: top },
        rank: shared.length,
      });
    }
  }

  candidates.sort((x, y) => y.rank - x.rank);
  const used = new Set<string>();
  const out: SimilarCategoryPair[] = [];
  for (const c of candidates) {
    if (used.has(c.pair.sourceId) || used.has(c.pair.targetId)) continue;
    used.add(c.pair.sourceId);
    used.add(c.pair.targetId);
    out.push(c.pair);
  }
  return out;
}

/**
 * Normalise the `exclude` query param. Express turns `?exclude=a&exclude=b` into an
 * array, so accept a string or a string array, split each on commas, trim and drop
 * empties. Anything else reads as no exclusions.
 */
export function parseExcludeParam(raw: unknown): string[] {
  const parts = Array.isArray(raw) ? raw : [raw];
  return parts
    .filter((p): p is string => typeof p === 'string')
    .flatMap((p) => p.split(','))
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// H8 — mirror pairs (a suspected own-account transfer booked as expense + income)
// ---------------------------------------------------------------------------

export const MIRROR_PAIR_LOOKBACK_DAYS = 90;
const MAX_MIRROR_PAIRS = 10;

export interface MirrorRowIn {
  id: string;
  clientId: string | null;
  accountId: string;
  accountName: string;
  date: Date;
  amount: number;
  currencyCode: string;
  description: string | null;
}

const toPairRow = (r: MirrorRowIn): MirrorPairRow => ({
  id: r.id,
  clientId: r.clientId,
  accountId: r.accountId,
  accountName: r.accountName,
  date: isoDay(r.date),
  description: r.description,
});

/** A recorded AccountTransfer, as far as mirror-pair coverage needs it. */
export interface TransferIn {
  fromAccountId: string;
  fromCurrency: string;
  fromAmount: number;
  toAccountId: string;
  toCurrency: string;
  toAmount: number;
  date: Date;
}

/**
 * True when a recorded transfer already accounts for this pair: the same two accounts
 * (either direction), each row matching the transfer side of its own account in currency
 * and cents, and the transfer's UTC day within TRANSFER_PAIR_WINDOW_DAYS of either row.
 */
export function isPairCoveredByTransfer(e: MirrorRowIn, i: MirrorRowIn, t: TransferIn): boolean {
  const accounts = [t.fromAccountId, t.toAccountId];
  if (t.fromAccountId === t.toAccountId) return false;
  if (!accounts.includes(e.accountId) || !accounts.includes(i.accountId)) return false;
  const sideMatches = (r: MirrorRowIn) =>
    r.accountId === t.fromAccountId
      ? r.currencyCode === t.fromCurrency && toCents(r.amount) === toCents(t.fromAmount)
      : r.currencyCode === t.toCurrency && toCents(r.amount) === toCents(t.toAmount);
  if (!sideMatches(e) || !sideMatches(i)) return false;
  return (
    Math.abs(dayDiff(t.date, e.date)) <= TRANSFER_PAIR_WINDOW_DAYS ||
    Math.abs(dayDiff(t.date, i.date)) <= TRANSFER_PAIR_WINDOW_DAYS
  );
}

/**
 * Edge = expense and income in different accounts, same currency, equal cents, at most
 * TRANSFER_PAIR_WINDOW_DAYS apart. Precision over recall: a row with more than one edge
 * is dropped entirely, so only one-to-one edges survive. Of those, only pairs with exactly
 * one row in the current account are kept, and a pair a recorded transfer already covers
 * is dropped (a partial outcome or another device must not see it offered again);
 * newest first, at most ten.
 */
export function findMirrorPairs(
  expenses: MirrorRowIn[],
  incomes: MirrorRowIn[],
  currentAccountId: string,
  transfers: TransferIn[] = [],
): MirrorPair[] {
  const edges: { e: MirrorRowIn; i: MirrorRowIn }[] = [];
  const expEdges = new Map<string, number>();
  const incEdges = new Map<string, number>();
  // Incomes bucketed by `currency|cents`: each expense meets only the incomes it could pair with,
  // instead of every income of every eligible account over the lookback.
  const bucketKey = (r: MirrorRowIn) => `${r.currencyCode}|${toCents(r.amount)}`;
  const byAmount = new Map<string, MirrorRowIn[]>();
  for (const i of incomes) {
    const k = bucketKey(i);
    const bucket = byAmount.get(k);
    if (bucket) bucket.push(i);
    else byAmount.set(k, [i]);
  }
  for (const e of expenses) {
    for (const i of byAmount.get(bucketKey(e)) ?? []) {
      if (e.accountId === i.accountId) continue;
      if (Math.abs(dayDiff(e.date, i.date)) > TRANSFER_PAIR_WINDOW_DAYS) continue;
      edges.push({ e, i });
      expEdges.set(e.id, (expEdges.get(e.id) ?? 0) + 1);
      incEdges.set(i.id, (incEdges.get(i.id) ?? 0) + 1);
    }
  }
  const latest = (p: { e: MirrorRowIn; i: MirrorRowIn }) => Math.max(p.e.date.getTime(), p.i.date.getTime());
  return edges
    .filter(({ e, i }) => expEdges.get(e.id) === 1 && incEdges.get(i.id) === 1)
    .filter(({ e, i }) => (e.accountId === currentAccountId) !== (i.accountId === currentAccountId))
    .filter(({ e, i }) => !transfers.some((t) => isPairCoveredByTransfer(e, i, t)))
    .sort((a, b) => latest(b) - latest(a) || (a.e.id < b.e.id ? -1 : a.e.id > b.e.id ? 1 : 0))
    .slice(0, MAX_MIRROR_PAIRS)
    .map(({ e, i }) => ({
      expense: toPairRow(e),
      income: toPairRow(i),
      amount: toCents(e.amount) / 100,
      currencyCode: e.currencyCode,
    }));
}

// ---------------------------------------------------------------------------
// H9 — a merchant charged monthly that is not a tracked subscription
// ---------------------------------------------------------------------------

export const RECURRING_LOOKBACK_DAYS = 120;
const RECURRING_AMOUNT_TOLERANCE = 0.05;
const RECURRING_MAX_AGE_DAYS = 40;
const MAX_RECURRING_CANDIDATES = 10;

interface ChargeIn {
  id: string;
  merchant: string;
  amount: number;
  currencyCode: string;
  date: Date;
}

export function findRecurringCandidates(rows: ChargeIn[], tracked: string[], now: Date): RecurringCandidate[] {
  const trackedKeys = new Set(tracked.map((t) => (t ?? '').trim().toLowerCase()).filter(Boolean));
  const since = now.getTime() - RECURRING_LOOKBACK_DAYS * DAY_MS;
  const groups = new Map<string, ChargeIn[]>();
  for (const r of rows) {
    const key = (r.merchant ?? '').trim().toLowerCase();
    if (!key || r.date.getTime() < since) continue;
    const g = `${key}\u0000${r.currencyCode}`;
    const list = groups.get(g);
    if (list) list.push(r);
    else groups.set(g, [r]);
  }

  const out: { c: RecurringCandidate; at: number }[] = [];
  for (const list of groups.values()) {
    if (list.length < 3) continue;
    const last3 = [...list].sort((a, b) => a.date.getTime() - b.date.getTime() || (a.id < b.id ? -1 : 1)).slice(-3);
    const latest = last3[2];
    const key = latest.merchant.trim().toLowerCase();
    if (trackedKeys.has(key)) continue;
    const gaps = [dayDiff(last3[1].date, last3[0].date), dayDiff(last3[2].date, last3[1].date)];
    if (gaps.some((g) => g < MONTHLY_GAP_MIN || g > MONTHLY_GAP_MAX)) continue;
    const ref = Number(latest.amount);
    if (!(ref > 0)) continue;
    if (last3.some((r) => Math.abs(Number(r.amount) - ref) > ref * RECURRING_AMOUNT_TOLERANCE)) continue;
    if (dayDiff(now, latest.date) > RECURRING_MAX_AGE_DAYS) continue;
    out.push({
      c: {
        merchant: latest.merchant.trim(),
        merchantKey: key,
        amount: ref,
        currencyCode: latest.currencyCode,
        expenseIds: last3.map((r) => r.id),
      },
      at: latest.date.getTime(),
    });
  }
  return out
    .sort((a, b) => b.at - a.at)
    .slice(0, MAX_RECURRING_CANDIDATES)
    .map((x) => x.c);
}

// ---------------------------------------------------------------------------
// H11 — a user-created category unused for six months
// ---------------------------------------------------------------------------

export const UNUSED_CATEGORY_DAYS = 182;
const MAX_UNUSED_CATEGORIES = 20;

interface CategoryIn {
  id: string;
  type: string;
  isSystem: boolean;
  systemKey: string | null;
  parentId: string | null;
  createdAt: Date;
}

/**
 * `categories` are the account's LIVE categories, already in display (name) order —
 * the result keeps that order. `lastUsed` = latest use per category over all history;
 * `pinned` = ids an active budget allocation, active tracked subscription or merchant
 * rule refers to.
 */
export function findUnusedCategories(
  categories: CategoryIn[],
  lastUsed: Map<string, Date>,
  pinned: Set<string>,
  now: Date,
): UnusedCategory[] {
  const cutoff = now.getTime() - UNUSED_CATEGORY_DAYS * DAY_MS;
  const recentlyUsed = (id: string) => {
    const at = lastUsed.get(id);
    return !!at && at.getTime() >= cutoff;
  };
  const parents = new Set(categories.map((c) => c.parentId).filter((p): p is string => !!p));
  const out: UnusedCategory[] = [];
  for (const c of categories) {
    if (c.type !== 'expense' && c.type !== 'income') continue;
    if (c.isSystem || c.systemKey) continue;
    if (parents.has(c.id)) continue;
    if (c.createdAt.getTime() >= cutoff) continue;
    if (pinned.has(c.id)) continue;
    if (recentlyUsed(c.id)) continue;
    if (!categories.some((o) => o.id !== c.id && o.type === c.type && recentlyUsed(o.id))) continue;
    const at = lastUsed.get(c.id);
    out.push({ categoryId: c.id, type: c.type, lastUsedAt: at ? isoDay(at) : null });
    if (out.length >= MAX_UNUSED_CATEGORIES) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// H15 — a merchant booked almost only on another account
// ---------------------------------------------------------------------------

export const OTHER_ACCOUNT_LOOKBACK_DAYS = 180;
/** At least this many expenses of the merchant on the other account. */
const OTHER_ACCOUNT_MIN_ROWS = 3;
/** The other account holds at least this share of the merchant's expenses across the accounts. */
const OTHER_ACCOUNT_MIN_SHARE = 0.7;
/** …and at least this many times the current account's count. */
const OTHER_ACCOUNT_MIN_RATIO = 3;
const MAX_OTHER_ACCOUNT_MERCHANTS = 300;

export interface MerchantAccountCount {
  accountId: string;
  merchant: string;
  count: number;
  /** Latest row date, to pick the display spelling. */
  latest: Date;
}

/**
 * H15. For each merchant key, the account other than `currentAccountId` with the most expenses of
 * it. Offered when that account has >= 3 of them, >= 70 % of all of them across `accounts`, and at
 * least three times the current account's count (so the one wrong row being looked at — or one
 * stray — does not cancel the hint, while a merchant the user really splits never fires). A tie
 * between two other accounts is no answer. Only accounts in `accounts` (id → name) are counted.
 */
export function findOtherAccountMerchants(
  rows: MerchantAccountCount[],
  currentAccountId: string,
  accounts: ReadonlyMap<string, string>,
): OtherAccountMerchant[] {
  const byKey = new Map<string, Map<string, { count: number; latest: Date; merchant: string }>>();
  for (const r of rows) {
    if (!accounts.has(r.accountId)) continue;
    const key = (r.merchant ?? '').trim().toLowerCase();
    if (!key) continue;
    let perAccount = byKey.get(key);
    if (!perAccount) byKey.set(key, (perAccount = new Map()));
    const a = perAccount.get(r.accountId);
    if (!a) {
      perAccount.set(r.accountId, { count: r.count, latest: r.latest, merchant: r.merchant.trim() });
    } else {
      a.count += r.count;
      if (r.latest > a.latest) {
        a.latest = r.latest;
        a.merchant = r.merchant.trim();
      }
    }
  }

  const out: (OtherAccountMerchant & { count: number })[] = [];
  for (const [merchantKey, perAccount] of byKey) {
    let total = 0;
    let best: { accountId: string; count: number; merchant: string } | null = null;
    let tie = false;
    for (const [accountId, a] of perAccount) {
      total += a.count;
      if (accountId === currentAccountId) continue;
      if (!best || a.count > best.count) {
        best = { accountId, count: a.count, merchant: a.merchant };
        tie = false;
      } else if (a.count === best.count) {
        tie = true;
      }
    }
    if (!best || tie) continue;
    const current = perAccount.get(currentAccountId)?.count ?? 0;
    if (best.count < OTHER_ACCOUNT_MIN_ROWS) continue;
    if (best.count < OTHER_ACCOUNT_MIN_SHARE * total) continue;
    if (best.count < OTHER_ACCOUNT_MIN_RATIO * current) continue;
    out.push({
      merchantKey,
      merchant: best.merchant,
      accountId: best.accountId,
      accountName: accounts.get(best.accountId) ?? '',
      count: best.count,
    });
  }
  return out
    .sort((a, b) => b.count - a.count || a.merchantKey.localeCompare(b.merchantKey))
    .slice(0, MAX_OTHER_ACCOUNT_MERCHANTS)
    .map(({ count: _count, ...m }) => m);
}
