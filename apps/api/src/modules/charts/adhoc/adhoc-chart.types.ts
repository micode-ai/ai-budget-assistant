import type { ChartRefusal } from '../chart-types';
import type { ChartRefundRow } from '../chart-aggregation.util';

/** Rows read per chart (latest first); one more is fetched to detect truncation. */
export const ADHOC_ROW_CAP = 5000;
/** Search units handed to the semantic filter for a text subject. */
export const ADHOC_UNIT_CAP = 1500;

export type AdhocMeasure = 'expense' | 'income';
export type AdhocSubjectKind = 'auto' | 'project' | 'category' | 'tag' | 'merchant' | 'text';
export type AdhocGroupBy = 'category' | 'subcategory' | 'merchant' | 'item' | 'weekday' | 'member' | 'day' | 'week' | 'month';
export type AdhocForm = 'pie' | 'bar' | 'line';
export type AdhocPeriod =
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'this_year'
  | 'all_time'
  | 'custom';

export interface AdhocChartSpec {
  measure: AdhocMeasure;
  subject?: string;
  subjectKind: AdhocSubjectKind;
  groupBy: AdhocGroupBy;
  form: AdhocForm;
  period: AdhocPeriod;
  startDate?: string;
  endDate?: string;
}

export interface AdhocSlice {
  label: string;
  amount: number;
  pct: number;
  /**
   * Time groupings: the slot has not started yet (drawn empty, not zero spend); weekday grouping:
   * this weekday has no elapsed day in the window yet.
   */
  future?: boolean;
}

/**
 * A pie's "Other" slice, unfolded: the rows it sums, largest first, at most `OTHER_ROWS_CAP` by
 * name and the remainder as `moreCount`/`moreAmount`. Absent when the chart has no "Other" slice.
 */
export interface AdhocOtherBreakdown {
  label: string;
  rows: { label: string; amount: number }[];
  moreCount: number;
  moreAmount: number;
}

export type ResolvedKind = 'project' | 'category' | 'tag' | 'merchant' | 'text';

export interface AdhocSeries {
  measure: AdhocMeasure;
  form: AdhocForm;
  appliedForm: AdhocForm;
  appliedGroupBy: AdhocGroupBy;
  title: string;
  subjectLabel: string | null;
  subjectKind: ResolvedKind | null;
  total: number;
  currency: string;
  /** Time groupings: chronological, elapsed slots only. */
  rows: AdhocSlice[];
  fxApproximate: boolean;
  truncated: boolean;
  /** The cap that was hit (ADHOC_ROW_CAP or ADHOC_UNIT_CAP) — "based on the latest N" — or null. */
  truncatedLimit: number | null;
  /** Merchant grouping only: spend with no merchant, left out of the rows and the total (else 0). */
  noMerchantAmount: number;
  /** Refunds exist in the window but were not netted against the amounts shown. */
  refundsNotNetted: boolean;
  /** Text subject only. */
  matchedCount: number | null;
  startDate: string;
  endDate: string;
  alternatives: { kind: ResolvedKind; name: string }[];
  /** Pie groupings with an "Other" slice: what it holds. */
  other?: AdhocOtherBreakdown;
}

export type AdhocOutcome =
  | { ok: true; series: AdhocSeries }
  | { ok: false; refusal: ChartRefusal }
  | { ok: false; needsClarification: true; names: string[] };

export type Alt = { kind: ResolvedKind; name: string };

export type ResolvedSubject =
  | { kind: 'none' }
  | { kind: 'project' | 'tag'; id: string; name: string; alternatives: Alt[] }
  | { kind: 'category'; ids: string[]; name: string; alternatives: Alt[] }
  | {
      kind: 'merchant';
      /** trim().toLowerCase() of each matched spelling. */
      keys: string[];
      /** Raw DB `merchant` values that matched (untrimmed, original case). */
      spellings: string[];
      name: string;
      alternatives: Alt[];
    }
  | { kind: 'text'; text: string; name: string }
  | { kind: 'ambiguous'; names: string[] };

/** What `ChartSubjectResolver.resolve` returns: a subject, or "the model call was not allowed". */
export type ResolveOutcome = ResolvedSubject | { kind: 'rate_limited' };

export interface ResolveOptions {
  /**
   * Called right before the semantic-category model call (a semantic-cache miss only). It meters
   * that call; `false` means "not allowed", and resolve returns `{ kind: 'rate_limited' }` without
   * calling the model.
   */
  beforeModelCall?: () => Promise<boolean>;
}

/**
 * One counted piece of money behind an ad-hoc chart: an expense (or income), or a single matched
 * receipt line for a text subject. Amounts are already converted to the display currency.
 */
export interface AdhocUnit {
  /** The expense (or income) the money belongs to. */
  expenseId: string;
  /** The subject's share of this unit (sum of `parts`), converted. */
  amount: number;
  /** `@db.Date` value: its day is the UTC date. */
  date: Date;
  categoryId: string | null;
  merchant: string | null;
  /** Split-attributed amounts, filtered to the subject (a category subject keeps only its ids). */
  parts: { categoryId: string | null; amount: number }[];
  /**
   * `item` grouping only (expenses): the receipt lines behind `amount`, converted. Label is the
   * line's `canonicalName` (trimmed) else its `description`; an expense without lines is one line
   * labelled by its description, else merchant, else null (the aggregator localizes "Unnamed").
   * A category subject scales every line by `inSubjectShare / expenseAmount`; other subjects keep
   * line amounts as they are (they may not sum to the expense amount — discounts, deposits).
   */
  lines?: { label: string | null; amount: number }[];
  /** `member` grouping only: who paid — `paidByUserId ?? userId` for an expense, `userId` for an income. */
  payerId?: string | null;
}

export interface AdhocLoaded {
  measure: AdhocMeasure;
  units: AdhocUnit[];
  /** Refunds to net, already limited to the subject (for a category subject: only its share). */
  refunds: ChartRefundRow[];
  fxApproximate: boolean;
  /** The 5 000-row or 1 500-search-unit cap was hit; only the latest rows were read. */
  truncated: boolean;
  /** Which cap was hit: ADHOC_UNIT_CAP when the search-unit cap bound the read, else ADHOC_ROW_CAP; null when neither. */
  truncatedLimit: number | null;
  /** Earliest day key (`YYYY-MM-DD`) among `units`, null when there are none. */
  earliest: string | null;
  /** Text subject only: how many units the search matched. */
  matchedCount: number | null;
}
