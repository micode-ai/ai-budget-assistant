import { attributeRefund } from '../../../common/utils/refund-netting';
import { dayKeyOf, groupMerchantTotals } from '../chart-aggregation.util';
import { mondayOf } from '../chart-period.util';
import type { AdhocGroupBy, AdhocLoaded, AdhocSlice } from './adhoc-chart.types';

export interface AdhocAggregateInput {
  loaded: AdhocLoaded;
  groupBy: AdhocGroupBy;
  /** `slotsOf` of the window in its bucket (the groupBy itself for time groupings). */
  slots: { start: string; label: string }[];
  /** `slotsOf` of the window by month: used when a one-slice income pie regroups to `month`. */
  monthSlots: { start: string; label: string }[];
  /** The user's calendar today: later slots are never drawn. */
  today: string;
  parentOf: (id: string) => string | null;
  categoryName: (id: string | null) => string;
  otherLabel: string;
}

export interface AdhocAggregate {
  rows: AdhocSlice[];
  total: number;
  appliedGroupBy: AdhocGroupBy;
  /** Merchant grouping only: spend with no merchant, left out of the rows and the total (else 0). */
  noMerchantAmount: number;
}

type NameRows = { rows: AdhocSlice[]; total: number; noMerchantAmount: number };

const MAX_SLICES = 6;
const MIN_SLICE_SHARE = 0.02;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const EMPTY = (groupBy: AdhocGroupBy): AdhocAggregate => ({
  rows: [],
  total: 0,
  appliedGroupBy: groupBy,
  noMerchantAmount: 0,
});

/** Integer percentages of the positive amounts summing to exactly 100 (largest remainder); others 0. */
function percentages(amounts: number[]): number[] {
  const total = amounts.reduce((s, a) => s + (a > 0 ? a : 0), 0);
  if (total <= 0) return amounts.map(() => 0);
  const raw = amounts.map((a) => (a > 0 ? (a / total) * 100 : 0));
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((s, x) => s + x, 0);
  raw
    .map((v, i) => ({ i, rem: v - Math.floor(v), positive: amounts[i] > 0 }))
    .filter((x) => x.positive)
    .sort((a, b) => b.rem - a.rem || a.i - b.i)
    .forEach(({ i }) => {
      if (left > 0) {
        pct[i] += 1;
        left -= 1;
      }
    });
  return pct;
}

/**
 * Pie rows: at most 6 named slices plus "Other"; a slice under 2% of the drawn total folds into
 * "Other". Entries at or below 0 cannot be drawn. The total is the full net sum clamped at 0
 * (the `byCategory` rule), so a refund larger than a category's spend still lowers it.
 */
function pieRows(
  totals: Map<string | null, number>,
  name: (key: string | null) => string,
  otherLabel: string
): { rows: AdhocSlice[]; total: number } {
  const total = Math.max(0, round2([...totals.values()].reduce((s, v) => s + v, 0)));
  const positive = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const drawn = positive.reduce((s, [, v]) => s + v, 0);
  if (total <= 0 || drawn <= 0) return { rows: [], total: 0 };

  const big = positive.filter(([, v]) => v / drawn >= MIN_SLICE_SHARE).slice(0, MAX_SLICES);
  // Never a lone "Other": the top slice is always drawn, even under 2%.
  const kept = big.length ? big : positive.slice(0, 1);
  const keptKeys = new Set(kept.map(([k]) => k));
  const other = positive.filter(([k]) => !keptKeys.has(k)).reduce((s, [, v]) => s + v, 0);
  const slices = kept.map(([k, v]) => ({ label: name(k), amount: round2(v) }));
  if (other > 0) slices.push({ label: otherLabel, amount: round2(other) });
  const pct = percentages(slices.map((s) => s.amount));
  return { rows: slices.map((s, i) => ({ ...s, pct: pct[i] })), total };
}

function categoryTotals(
  loaded: AdhocLoaded,
  keyOf: (id: string) => string
): Map<string | null, number> {
  const totals = new Map<string | null, number>();
  const add = (categoryId: string | null | undefined, amount: number) => {
    const key = categoryId ? keyOf(categoryId) : null;
    totals.set(key, (totals.get(key) ?? 0) + amount);
  };
  for (const u of loaded.units) for (const p of u.parts) add(p.categoryId, p.amount);
  for (const f of loaded.refunds) for (const p of attributeRefund(f)) add(p.categoryId, -p.amount);
  return totals;
}

/** Rolls a category into its parent when the parent is itself top-level (`totalsByParentCategory`'s rule). */
function rollUp(parentOf: (id: string) => string | null): (id: string) => string {
  const isTop = (id: string): boolean => {
    const p = parentOf(id);
    return p === null || p === id;
  };
  return (id) => {
    const p = parentOf(id);
    return p === null || p === id || !isTop(p) ? id : p;
  };
}

function nameRows(input: AdhocAggregateInput, groupBy: AdhocGroupBy): NameRows {
  const { loaded, otherLabel, categoryName } = input;
  if (groupBy === 'merchant') {
    // Like the bot's top-merchants chart: gross matched share per merchant, no refund netting, and
    // rows without a merchant are not ranked.
    const { groups, noMerchantAmount } = groupMerchantTotals(
      loaded.units.map((u) => ({ amount: u.amount, merchant: u.merchant }))
    );
    const totals = new Map<string | null, number>(groups.map((g) => [g.key, g.amount]));
    const label = new Map(groups.map((g) => [g.key, g.merchant]));
    const pie = pieRows(totals, (k) => label.get(k as string) ?? categoryName(null), otherLabel);
    return {
      rows: pie.rows,
      total: round2(pie.rows.reduce((s, r) => s + r.amount, 0)),
      noMerchantAmount,
    };
  }
  const keyOf = groupBy === 'category' ? rollUp(input.parentOf) : (id: string) => id;
  return {
    ...pieRows(categoryTotals(loaded, keyOf), categoryName, otherLabel),
    noMerchantAmount: 0,
  };
}

function timeRows(
  loaded: AdhocLoaded,
  bucket: 'day' | 'week' | 'month',
  slots: { start: string; label: string }[],
  today: string
): { rows: AdhocSlice[]; total: number } {
  const slotKey = (k: string): string =>
    bucket === 'day' ? k : bucket === 'week' ? mondayOf(k) : `${k.slice(0, 7)}-01`;
  const sums = new Map<string, number>();
  const add = (date: Date, amount: number) => {
    const k = slotKey(dayKeyOf(date));
    sums.set(k, (sums.get(k) ?? 0) + amount);
  };
  for (const u of loaded.units) add(u.date, u.amount);
  for (const f of loaded.refunds) add(f.date, -(Number(f.amount) || 0));

  // Only elapsed slots are drawn: a future slot is absent, never a 0 bar.
  const drawn = slots
    .filter((s) => s.start <= today)
    .map((s) => ({ label: s.label, amount: round2(sums.get(s.start) ?? 0) }));
  const total = Math.max(0, round2(drawn.reduce((s, r) => s + r.amount, 0)));
  if (total <= 0) return { rows: [], total: 0 };
  const pct = percentages(drawn.map((r) => r.amount));
  return { rows: drawn.map((r, i) => ({ ...r, pct: pct[i] })), total };
}

const TIME: AdhocGroupBy[] = ['day', 'week', 'month'];

/**
 * Turns loaded units into chart rows. Name groupings are pies (≤ 6 + Other, < 2% folded); a pie that
 * comes out as ONE slice is regrouped (expense category/subcategory → merchant when that pie has
 * ≥ 2 slices and the same total; income → month) and reported in `appliedGroupBy`. Time groupings draw elapsed slots only, chronologically. A net total
 * at or below 0 yields `rows: []`, `total: 0`.
 */
export function aggregateAdhoc(input: AdhocAggregateInput): AdhocAggregate {
  const income = input.loaded.measure === 'income';
  // Income has no merchant.
  const groupBy: AdhocGroupBy = income && input.groupBy === 'merchant' ? 'category' : input.groupBy;

  if (TIME.includes(groupBy)) {
    const r = timeRows(input.loaded, groupBy as 'day' | 'week' | 'month', input.slots, input.today);
    return r.rows.length ? { ...r, appliedGroupBy: groupBy, noMerchantAmount: 0 } : EMPTY(groupBy);
  }

  const r = nameRows(input, groupBy);
  if (r.rows.length === 0 || r.total <= 0) return EMPTY(groupBy);
  if (r.rows.length === 1) {
    if (income) {
      const m = timeRows(input.loaded, 'month', input.monthSlots, input.today);
      if (m.rows.length) return { ...m, appliedGroupBy: 'month', noMerchantAmount: 0 };
    } else if (groupBy !== 'merchant') {
      // Only when the merchant pie tells the same story: ≥ 2 slices and the same total (no
      // merchantless spend, no refunds — merchant grouping is gross). Otherwise keep the one slice.
      const m = nameRows(input, 'merchant');
      if (m.rows.length >= 2 && Math.abs(m.total - r.total) < 0.01) {
        return { ...m, appliedGroupBy: 'merchant' };
      }
    }
  }
  return { ...r, appliedGroupBy: groupBy };
}
