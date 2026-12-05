import type { Category, ContextHintsResponse, Expense, Income } from '@budget/shared-types';
import type { HintCandidate } from './hintTypes';

/**
 * H11 — "a category nobody uses any more → merge it into another". The server finds user-created
 * categories with no expense, income or split in six months while a same-type sibling has one
 * (`ContextHintsResponse.unusedCategories`, silent on an encrypted account); the device decides
 * which one Categories settings offers. Suggest-only: the action opens the existing merge sheet
 * with the category as the source, and the user picks the target and confirms.
 *
 * Pure: no React, no stores, no i18n instance.
 */

/** A server answer resolved to the live local category. */
export interface LiveUnusedCategory {
  category: Category;
  /** YYYY-MM-DD, or null = never used. */
  lastUsedAt: string | null;
}

const DAY_MS = 86_400_000;
/** The device's "recently used" window — the server's six months. */
export const RECENT_USE_DAYS = 182;
/** Within this, the sentence names the last-use month; beyond it, the long variant. */
const NAME_MONTH_DAYS = 365;

/** A calendar day as a whole number: a `YYYY-MM-DD…` string by its digits, a `Date` by its LOCAL day. */
function dayNumber(d: Date | string | null | undefined): number | null {
  if (d == null) return null;
  if (typeof d === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS;
  }
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;
}

/**
 * Category ids the store shows used within `RECENT_USE_DAYS` of `now` — expenses (own category and
 * every split), incomes. The server answer can lag a use made a moment ago by up to 600 s, so the
 * device drops those (Review Focus 3).
 */
export function recentCategoryUse(
  expenses: readonly Expense[],
  incomes: readonly Income[],
  now: Date,
): Set<string> {
  const today = dayNumber(now);
  const used = new Set<string>();
  if (today === null) return used;
  const recent = (d: Date | string | undefined) => {
    const day = dayNumber(d as Date | string | undefined);
    return day !== null && day >= today - RECENT_USE_DAYS;
  };
  for (const e of expenses) {
    if (e.isDeleted || !recent(e.date)) continue;
    if (e.categoryId) used.add(e.categoryId);
    for (const s of e.splits ?? []) if (s.categoryId) used.add(s.categoryId);
    for (const s of e.categorySplits ?? []) if (s.categoryId) used.add(s.categoryId);
  }
  for (const i of incomes) {
    if ((i as { isDeleted?: boolean }).isDeleted || !recent(i.date)) continue;
    if (i.categoryId) used.add(i.categoryId);
  }
  return used;
}

/**
 * The unused categories of the answer stamped for `accountId` only, resolved to live local rows
 * (by id, or a device row still carrying the server id as its clientId), of the answered type,
 * minus every category the store shows used recently. A missing field (an older API) is none.
 */
export function liveUnusedCategories(
  data: ContextHintsResponse | null,
  accountId: string | null,
  live: Category[],
  recentUse: ReadonlySet<string>,
): LiveUnusedCategory[] {
  if (!data || !accountId || data.accountId !== accountId) return [];
  const answered = (data as Partial<ContextHintsResponse>).unusedCategories ?? [];
  const out: LiveUnusedCategory[] = [];
  const seen = new Set<string>();
  for (const u of answered) {
    const category = live.find((c) => !c.isDeleted && (c.id === u.categoryId || c.clientId === u.categoryId));
    if (!category || category.type !== u.type || seen.has(category.id)) continue;
    if (recentUse.has(category.id) || recentUse.has(u.categoryId) || (!!category.clientId && recentUse.has(category.clientId))) {
      continue;
    }
    seen.add(category.id);
    out.push({ category, lastUsedAt: u.lastUsedAt });
  }
  return out;
}

/** H11 candidates in list order. A write hint: hidden for viewers / archived trips. */
export function unusedCategoryHints(list: readonly LiveUnusedCategory[]): HintCandidate[] {
  return list.map((u) => ({ id: 'unusedCategory', slot: 'categoryRow', subject: u.category.id, write: true }));
}

type Translate = (key: string, opts?: Record<string, unknown>) => string;

/**
 * The sentence. A last use within a year names its month (`monthName` — Intl with
 * `getIntlLocale()`, never a raw app code); older, or never used, is the long variant. No count.
 */
export function unusedCategoryText(
  u: LiveUnusedCategory,
  now: Date,
  t: Translate,
  monthName: (d: Date) => string | null,
): string {
  const long = () => t('contextHints.unusedCategoryLong');
  const last = dayNumber(u.lastUsedAt);
  const today = dayNumber(now);
  const m = u.lastUsedAt ? /^(\d{4})-(\d{2})/.exec(u.lastUsedAt) : null;
  if (last === null || today === null || !m || today - last > NAME_MONTH_DAYS) return long();
  const year = Number(m[1]);
  const monthIndex = Number(m[2]) - 1;
  // Within a year, the current calendar month is either this month or the same month a year ago —
  // "since December" read in December is ambiguous, so the long sentence.
  if (monthIndex === now.getMonth()) return long();
  const month = monthName(new Date(year, monthIndex, 1));
  // No month name in the user's language: never an English month inside another language.
  if (!month) return long();
  return t(u.category.type === 'income' ? 'contextHints.unusedCategoryIncome' : 'contextHints.unusedCategoryExpense', {
    month,
  });
}

/**
 * The month as it reads after "since" in `locale`: the month part of a day-and-month date, which
 * is the genitive in Slavic languages ("с мая", "od maja"); a bare month where parts are missing.
 * `null` when Intl cannot format it — the caller then uses the long sentence.
 */
export function sinceMonthName(d: Date, locale: string): string | null {
  try {
    const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
    if (typeof fmt.formatToParts === 'function') {
      const part = fmt.formatToParts(d).find((p) => p.type === 'month');
      if (part?.value) return part.value;
    }
    return new Intl.DateTimeFormat(locale, { month: 'long' }).format(d) || null;
  } catch {
    return null;
  }
}

export interface CompleteUnusedMergeDeps {
  dismiss: (id: 'unusedCategory', subject: string) => void;
  invalidate: () => void;
}

/** After the merge sheet's success path: the hint is done, and the hints are asked for again. */
export function completeUnusedCategoryMerge(subject: string, deps: CompleteUnusedMergeDeps): void {
  deps.dismiss('unusedCategory', subject);
  deps.invalidate();
}
