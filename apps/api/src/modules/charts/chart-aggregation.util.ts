import { attributeToCategories, AttributableSplit } from '../../common/utils/category-attribution';
import { attributeRefund } from '../../common/utils/refund-netting';
import { applyUnitRate, unitRate } from '../../common/utils/fx';

/**
 * Pure aggregation behind the bot charts. Callers pass rows already filtered
 * (`isDeleted=false, isPlanned=false, isSplitReceivable=false`) — the filter lives in the Prisma `where`.
 * Spend rules mirror the Analytics screen: split attribution, refund netting, subcategories rolled
 * into their parent. Structurally compatible with `AttributableExpense` / `RefundRow`.
 */
export interface ChartExpenseRow {
  id: string;
  amount: number;
  currencyCode: string;
  /** `@db.Date` value: its day is the UTC date. */
  date: Date;
  categoryId: string | null;
  categorySplits?: AttributableSplit[] | null;
  splits?: AttributableSplit[] | null;
  /** Only loaded for the merchants chart. */
  merchant?: string | null;
  /** Only loaded for the member chart: who PAID (`paidByUserId`, else the user who logged it). */
  userId?: string | null;
}

export interface ChartRefundRow {
  amount: number;
  currencyCode: string;
  date: Date;
  refundOfExpense: ChartExpenseRow | null;
}

export interface ChartSlice {
  name: string;
  amount: number;
  pct: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** UTC calendar day (`YYYY-MM-DD`) of a `@db.Date` value; same as mobile `localDayKey` for UTC midnight. */
export function dayKeyOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Converts every row (and its split amounts) to `base`. A row whose currency has no rate is
 * dropped and flags `fxApproximate`; nothing is ever summed unconverted.
 */
export function convertRows<
  T extends {
    amount: number;
    currencyCode: string;
    categorySplits?: AttributableSplit[] | null;
    splits?: AttributableSplit[] | null;
  },
>(
  rows: T[],
  base: string,
  rates: Record<string, number> | null
): { rows: T[]; fxApproximate: boolean } {
  const out: T[] = [];
  let fxApproximate = false;
  const convertSplits = (list: AttributableSplit[] | null | undefined, rate: number) =>
    Array.isArray(list)
      ? list.map((s) => ({ ...s, amount: applyUnitRate(Number(s.amount) || 0, rate) }))
      : list;
  for (const row of rows) {
    const rate = unitRate(row.currencyCode, base, rates);
    if (rate === null) {
      fxApproximate = true;
      continue;
    }
    if (row.currencyCode === base) {
      out.push(row);
      continue;
    }
    const next: T = { ...row, amount: applyUnitRate(row.amount, rate), currencyCode: base };
    if ('categorySplits' in row) next.categorySplits = convertSplits(row.categorySplits, rate);
    if ('splits' in row) next.splits = convertSplits(row.splits, rate);
    out.push(next);
  }
  return { rows: out, fxApproximate };
}

/** Net daily spend, keys `from`..`to` inclusive (`YYYY-MM-DD`), empty days are 0. A day can be net-negative (refund larger than the day's spend); nothing is clamped here. */
export function bucketByDay(
  rows: ChartExpenseRow[],
  refunds: ChartRefundRow[],
  from: string,
  to: string
): Map<string, number> {
  const out = new Map<string, number>();
  const cursor = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T00:00:00.000Z`);
  for (; cursor.getTime() <= end.getTime(); cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    out.set(dayKeyOf(cursor), 0);
  }
  for (const r of rows) {
    const k = dayKeyOf(r.date);
    if (out.has(k)) out.set(k, (out.get(k) ?? 0) + (Number(r.amount) || 0));
  }
  for (const f of refunds) {
    const k = dayKeyOf(f.date);
    if (out.has(k)) out.set(k, (out.get(k) ?? 0) - (Number(f.amount) || 0));
  }
  for (const [k, v] of out) out.set(k, round2(v));
  return out;
}

/**
 * Net spend per top-level category (key null = uncategorised); children roll into `parentOf(id)`.
 * Zero and negative entries are kept (nothing is clamped). Like the app's `rollUpCategoryTotals`, a key
 * rolls into a parent only when that parent is itself top-level (self-parent or a 3-level chain stays top).
 */
export function totalsByParentCategory(
  rows: ChartExpenseRow[],
  refunds: ChartRefundRow[],
  parentOf: (id: string) => string | null
): Map<string | null, number> {
  const totals = new Map<string | null, number>();
  const isTop = (id: string): boolean => {
    const p = parentOf(id);
    return p === null || p === id;
  };
  const rollKey = (id: string): string => {
    const p = parentOf(id);
    return p === null || p === id || !isTop(p) ? id : p;
  };
  const add = (categoryId: string | null | undefined, amount: number) => {
    const id = categoryId ?? null;
    const key = id === null ? null : rollKey(id);
    totals.set(key, (totals.get(key) ?? 0) + amount);
  };
  for (const r of rows) for (const p of attributeToCategories(r)) add(p.categoryId, p.amount);
  for (const f of refunds) for (const p of attributeRefund(f)) add(p.categoryId, -p.amount);
  const out = new Map<string | null, number>();
  for (const [k, v] of totals) out.set(k, round2(v));
  return out;
}

/**
 * Net spend per payer (`userId` here is the payer: `paidByUserId ?? userId`; key null = unknown). A refund
 * nets against the payer of its ORIGINAL expense. Zero and negative entries are kept; callers filter.
 */
export function totalsByMember(
  rows: ChartExpenseRow[],
  refunds: ChartRefundRow[]
): Map<string | null, number> {
  const totals = new Map<string | null, number>();
  const add = (id: string | null | undefined, amount: number) => {
    const key = id ?? null;
    totals.set(key, (totals.get(key) ?? 0) + amount);
  };
  for (const r of rows) add(r.userId, Number(r.amount) || 0);
  for (const f of refunds) add(f.refundOfExpense?.userId, -(Number(f.amount) || 0));
  const out = new Map<string | null, number>();
  for (const [k, v] of totals) out.set(k, round2(v));
  return out;
}

/**
 * Top `max` categories by amount plus an "Other" slice when there are more than `max`.
 * Entries at or below 0 cannot be drawn and are excluded from the rows. The caller's total is the full
 * netted sum (including excluded negatives) clamped once at 0 (`netOfRefunds` semantics); the rows plus
 * the excluded entries reconcile with that sum. Percentages are integers summing to exactly 100 over
 * the drawn rows (largest remainder).
 */
export function topWithOther(
  totals: Map<string | null, number>,
  names: (id: string | null) => string,
  otherLabel: string,
  max = 6
): ChartSlice[] {
  const sorted = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const slices: { name: string; amount: number }[] = sorted
    .slice(0, max)
    .map(([id, amount]) => ({ name: names(id), amount }));
  if (sorted.length > max) {
    slices.push({
      name: otherLabel,
      amount: round2(sorted.slice(max).reduce((s, [, v]) => s + v, 0)),
    });
  }
  const total = slices.reduce((s, x) => s + x.amount, 0);
  if (total <= 0) return [];
  const raw = slices.map((s) => (s.amount / total) * 100);
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((s, x) => s + x, 0);
  raw
    .map((v, i) => ({ i, rem: v - Math.floor(v) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i)
    .forEach(({ i }) => {
      if (left > 0) {
        pct[i] += 1;
        left -= 1;
      }
    });
  return slices.map((s, i) => ({ ...s, pct: pct[i] }));
}

export interface ChartIncomeRow {
  amount: number;
  /** `@db.Date` value: its day is the UTC date. */
  date: Date;
}

/**
 * Income and expense per window (`from`/`to` inclusive day keys, oldest first). Mirrors the app's
 * `monthlyCashFlow`: a row counts in the window holding its day. Expenses are net of refunds dated in
 * the same window (the refund's own month). The expense is NOT clamped: a refund larger than the month's spend yields a negative expense so the net keeps it (callers draw max(0, expense)).
 * Callers pass income rows with linked refunds already excluded.
 */
export function monthlyIncomeExpense(
  expenses: ChartExpenseRow[],
  refunds: ChartRefundRow[],
  incomes: ChartIncomeRow[],
  windows: { from: string; to: string }[]
): { income: number; expense: number }[] {
  const within = (d: Date, w: { from: string; to: string }): boolean => {
    const k = dayKeyOf(d);
    return k >= w.from && k <= w.to;
  };
  return windows.map((w) => {
    const spent = expenses.filter((e) => within(e.date, w)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const refunded = refunds.filter((f) => within(f.date, w)).reduce((s, f) => s + (Number(f.amount) || 0), 0);
    const income = incomes.filter((i) => within(i.date, w)).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    return { income: round2(income), expense: round2(spent - refunded) };
  });
}

export interface ChartMerchantRow {
  amount: number;
  merchant?: string | null;
}

export interface MerchantTotal {
  /** `trim().toLowerCase()` of the spelling. */
  key: string;
  /** The most common spelling in the group (first seen wins a tie). */
  merchant: string;
  amount: number;
}

/**
 * Mirrors the app's `groupMerchants` (merchantGrouping.ts): one group per `trim().toLowerCase()`,
 * labelled with its most common spelling, largest amount first. Rows without a merchant are not ranked;
 * their sum is returned as `noMerchantAmount`.
 */
export function groupMerchantTotals(rows: ChartMerchantRow[]): {
  groups: MerchantTotal[];
  noMerchantAmount: number;
} {
  const groups = new Map<string, { amount: number; spellings: Map<string, number> }>();
  let noMerchant = 0;
  for (const r of rows) {
    const amount = Number(r.amount) || 0;
    const raw = r.merchant?.trim();
    if (!raw) {
      noMerchant += amount;
      continue;
    }
    const key = raw.toLowerCase();
    const g = groups.get(key) ?? { amount: 0, spellings: new Map<string, number>() };
    g.amount += amount;
    g.spellings.set(raw, (g.spellings.get(raw) ?? 0) + 1);
    groups.set(key, g);
  }
  const out: MerchantTotal[] = [...groups.entries()].map(([key, g]) => {
    let best = '';
    let bestCount = 0;
    for (const [spelling, count] of g.spellings) {
      if (count > bestCount) {
        best = spelling;
        bestCount = count;
      }
    }
    return { key, merchant: best, amount: round2(g.amount) };
  });
  out.sort((a, b) => b.amount - a.amount);
  return { groups: out, noMerchantAmount: round2(noMerchant) };
}
