import { attributeRefund } from '../../../common/utils/refund-netting';
import {
  type ChartExpenseRow,
  dayKeyOf,
  groupMerchantTotals,
  topWithOther,
  totalsByMember,
} from '../chart-aggregation.util';
import { addDays, mondayOf } from '../chart-period.util';
import type { AdhocGroupBy, AdhocLoaded, AdhocOtherBreakdown, AdhocSlice } from './adhoc-chart.types';

export interface AdhocAggregateInput {
  loaded: AdhocLoaded;
  groupBy: AdhocGroupBy;
  /** `slotsOf` of the window in its bucket (the groupBy itself for time groupings). */
  slots: { start: string; label: string }[];
  /** `slotsOf` of the window by month: used when a one-slice income pie regroups to `month`. */
  monthSlots: { start: string; label: string }[];
  /** The user's calendar today: later slots are never drawn. */
  today: string;
  /** Window bounds (`YYYY-MM-DD`, inclusive): `weekday` decides which weekdays have an elapsed day. */
  from: string;
  to: string;
  /** `weekday` only: seven localized short names, Monday first. */
  weekdayLabels: string[];
  /**
   * `member` only: display name of a CURRENT member (the caller supplies the blank-name fallback);
   * `undefined` means "not a current member" — departed members and unknown payers (`null`) share
   * ONE row labelled `formerMemberLabel`.
   */
  memberName: (id: string | null) => string | undefined;
  /** `member` only: label of the departed / unknown payers' row. */
  formerMemberLabel: string;
  /** `item` only: label of a line or expense with no name. */
  unnamedLabel: string;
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
  /** `item` only: refunds exist in the window and were not netted (a refund cannot be traced to a line). */
  refundsNotNetted: boolean;
  /** Pie groupings with an "Other" slice: what was folded into it (see `AdhocOtherBreakdown`). */
  other?: AdhocOtherBreakdown;
}

type PieRows = { rows: AdhocSlice[]; total: number; other?: AdhocOtherBreakdown };
type NameRows = PieRows & { noMerchantAmount: number };

const MAX_SLICES = 6;
const MIN_SLICE_SHARE = 0.02;
/** Folded rows listed by name in `other.rows`; the rest are summed into `moreCount`/`moreAmount`. */
export const OTHER_ROWS_CAP = 30;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const EMPTY = (groupBy: AdhocGroupBy): AdhocAggregate => ({
  rows: [],
  total: 0,
  appliedGroupBy: groupBy,
  noMerchantAmount: 0,
  refundsNotNetted: false,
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
): PieRows {
  const total = Math.max(0, round2([...totals.values()].reduce((s, v) => s + v, 0)));
  const positive = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const drawn = positive.reduce((s, [, v]) => s + v, 0);
  if (total <= 0 || drawn <= 0) return { rows: [], total: 0 };

  const big = positive.filter(([, v]) => v / drawn >= MIN_SLICE_SHARE).slice(0, MAX_SLICES);
  // Never a lone "Other": the top slice is always drawn, even under 2%.
  const kept = big.length ? big : positive.slice(0, 1);
  const keptKeys = new Set(kept.map(([k]) => k));
  const folded = positive.filter(([k]) => !keptKeys.has(k));
  const other = folded.reduce((s, [, v]) => s + v, 0);
  const slices = kept.map(([k, v]) => ({ label: name(k), amount: round2(v) }));
  if (other > 0) slices.push({ label: otherLabel, amount: round2(other) });
  const pct = percentages(slices.map((s) => s.amount));
  const rows = slices.map((s, i) => ({ ...s, pct: pct[i] }));
  if (other <= 0) return { rows, total };
  // What "Other" holds, so a follow-up question about that slice can be answered (it is a bucket,
  // not a category of the account).
  const listed = folded.slice(0, OTHER_ROWS_CAP);
  const rest = folded.slice(OTHER_ROWS_CAP);
  return {
    rows,
    total,
    other: {
      label: otherLabel,
      rows: listed.map(([k, v]) => ({ label: name(k), amount: round2(v) })),
      moreCount: rest.length,
      moreAmount: round2(rest.reduce((s, [, v]) => s + v, 0)),
    },
  };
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
      ...(pie.other ? { other: pie.other } : {}),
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

/**
 * Gross spend per item: every line keyed on `trim().toLowerCase()` of its label, shown under its most
 * frequent (trimmed) spelling, ties to the first seen. A null or blank label is the unnamed row.
 * Refunds are not netted (they cannot be traced to a line).
 */
function itemRows(input: AdhocAggregateInput): PieRows {
  const totals = new Map<string | null, number>();
  const spellings = new Map<string, Map<string, number>>();
  for (const u of input.loaded.units) {
    // A unit without lines still counts: one unnamed line of its whole amount.
    for (const line of u.lines ?? [{ label: null, amount: u.amount }]) {
      const label = line.label?.trim() || null;
      const key = label ? label.toLowerCase() : null;
      totals.set(key, (totals.get(key) ?? 0) + line.amount);
      if (key !== null && label) {
        const counts = spellings.get(key) ?? new Map<string, number>();
        counts.set(label, (counts.get(label) ?? 0) + 1);
        spellings.set(key, counts);
      }
    }
  }
  const display = (key: string | null): string => {
    const counts = key === null ? undefined : spellings.get(key);
    if (!counts) return input.unnamedLabel;
    let best = input.unnamedLabel;
    let bestCount = 0;
    // Map iteration is insertion order, so a strict `>` keeps the first seen on a tie.
    for (const [spelling, n] of counts) {
      if (n > bestCount) {
        best = spelling;
        bestCount = n;
      }
    }
    return best;
  };
  return pieRows(totals, display, input.otherLabel);
}

/** Monday-first index (0 = Monday … 6 = Sunday) of a calendar day key. */
const weekdayIndex = (key: string): number =>
  (new Date(`${key}T00:00:00.000Z`).getUTCDay() + 6) % 7;

/**
 * Net spend per weekday over the ELAPSED days of the window (`[from, min(to, today)]`); later days
 * are never read. Always seven rows, Monday first: a weekday with no elapsed day yet is
 * `future: true` with amount 0 (drawn as an outline), one with elapsed days but no spend is a real 0.
 */
function weekdayRows(input: AdhocAggregateInput): { rows: AdhocSlice[]; total: number } {
  const { from, today } = input;
  const end = input.to < today ? input.to : today;
  const elapsed = new Set<number>();
  for (let k = from; k <= end && elapsed.size < 7; k = addDays(k, 1)) elapsed.add(weekdayIndex(k));

  const sums = new Array<number>(7).fill(0);
  const add = (date: Date, amount: number) => {
    const k = dayKeyOf(date);
    if (k < from || k > end) return;
    sums[weekdayIndex(k)] += amount;
  };
  for (const u of input.loaded.units) add(u.date, u.amount);
  for (const f of input.loaded.refunds) add(f.date, -(Number(f.amount) || 0));

  const drawn = sums.map((v, i) => ({
    label: input.weekdayLabels[i] ?? '',
    amount: elapsed.has(i) ? round2(v) : 0,
    future: !elapsed.has(i),
  }));
  const total = Math.max(0, round2(drawn.reduce((s, r) => s + r.amount, 0)));
  if (total <= 0) return { rows: [], total: 0 };
  const pct = percentages(drawn.map((r) => r.amount));
  return { rows: drawn.map((r, i) => ({ ...r, pct: pct[i] })), total };
}

/**
 * Net spend per payer, `ChartDataService.memberSplit`'s rules: `totalsByMember` (a refund nets against
 * its original's payer), every payer that is not a current member (departed, unknown) folded into ONE
 * "Former member" row, ranked by `topWithOther` (top 6 + Other, no small-share fold). The total is the
 * net sum of all payers clamped once at 0.
 */
function memberRows(input: AdhocAggregateInput): { rows: AdhocSlice[]; total: number } {
  const rows: ChartExpenseRow[] = input.loaded.units.map((u) => ({
    id: u.expenseId,
    amount: u.amount,
    currencyCode: '',
    date: u.date,
    categoryId: u.categoryId,
    userId: u.payerId ?? null,
  }));
  const totals = new Map<string | null, number>();
  for (const [id, v] of totalsByMember(rows, input.loaded.refunds)) {
    const key = id !== null && input.memberName(id) !== undefined ? id : null;
    totals.set(key, round2((totals.get(key) ?? 0) + v));
  }
  const name = (id: string | null): string =>
    (id !== null ? input.memberName(id) : undefined) ?? input.formerMemberLabel;
  const slices = topWithOther(totals, name, input.otherLabel, MAX_SLICES);
  const total = Math.max(0, round2([...totals.values()].reduce((s, v) => s + v, 0)));
  if (slices.length === 0 || total <= 0) return { rows: [], total: 0 };
  return { rows: slices.map((s) => ({ label: s.name, amount: s.amount, pct: s.pct })), total };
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
  // Income has no merchant and no receipt lines.
  const groupBy: AdhocGroupBy =
    income && (input.groupBy === 'merchant' || input.groupBy === 'item')
      ? 'category'
      : input.groupBy;
  const plain = { noMerchantAmount: 0, refundsNotNetted: false };

  if (TIME.includes(groupBy)) {
    const r = timeRows(input.loaded, groupBy as 'day' | 'week' | 'month', input.slots, input.today);
    return r.rows.length ? { ...r, ...plain, appliedGroupBy: groupBy } : EMPTY(groupBy);
  }
  // No one-slice regroup for these three: a one-row item/member pie is drawn as bars by the template.
  if (groupBy === 'item' || groupBy === 'weekday' || groupBy === 'member') {
    const r =
      groupBy === 'item'
        ? itemRows(input)
        : groupBy === 'weekday'
          ? weekdayRows(input)
          : memberRows(input);
    if (r.rows.length === 0 || r.total <= 0) return EMPTY(groupBy);
    return {
      ...r,
      ...plain,
      appliedGroupBy: groupBy,
      refundsNotNetted: groupBy === 'item' && input.loaded.refunds.length > 0,
    };
  }

  const r = nameRows(input, groupBy);
  if (r.rows.length === 0 || r.total <= 0) return EMPTY(groupBy);
  if (r.rows.length === 1) {
    if (income) {
      const m = timeRows(input.loaded, 'month', input.monthSlots, input.today);
      if (m.rows.length) return { ...m, ...plain, appliedGroupBy: 'month' };
    } else if (groupBy !== 'merchant') {
      // Only when the merchant pie tells the same story: ≥ 2 slices and the same total (no
      // merchantless spend, no refunds — merchant grouping is gross). Otherwise keep the one slice.
      const m = nameRows(input, 'merchant');
      if (m.rows.length >= 2 && Math.abs(m.total - r.total) < 0.01) {
        return { ...m, appliedGroupBy: 'merchant', refundsNotNetted: false };
      }
    }
  }
  return { ...r, appliedGroupBy: groupBy, refundsNotNetted: false };
}
