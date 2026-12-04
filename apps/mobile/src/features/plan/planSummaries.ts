import type { DebtSummary, InstallmentPlan, SavingsGoal, UserSubscription, WishlistItem } from '@budget/shared-types';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { isInMonthEndWindow } from '@/features/forYou/forYouRules';

/**
 * Calendar day (`YYYY-MM-DD`) of a debt's due date, which reaches us from two sources:
 * - rows pulled from the server (Prisma `@db.Date`) are exactly UTC midnight: take the UTC day,
 *   since local components would read a day early west of UTC;
 * - rows created or edited on this device hold the date picker's LOCAL instant until re-pulled
 *   (e.g. 2026-12-03T23:00Z for 4 Dec in Warsaw): take the local day.
 * An instant that is not exactly UTC midnight is therefore a local picker value.
 */
export function debtDueDay(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  const isUtcMidnight =
    d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0;
  if (!isUtcMidnight) return toDateInputValue(d);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${m}-${day}`;
}

export function budgetsClosestToLimit<T extends { id: string; spent: number; limit: number }>(items: T[], n = 3): T[] {
  const ratio = (b: T) => (b.limit > 0 ? b.spent / b.limit : -Infinity);
  return [...items]
    .sort((a, b) => {
      const d = ratio(b) - ratio(a);
      // Two zero-limit rows give -Infinity - -Infinity = NaN: fall through to the id tie-break.
      if (d !== 0 && !Number.isNaN(d)) return d;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
    .slice(0, n);
}

export function activeGoals(goals: SavingsGoal[], n = 3): SavingsGoal[] {
  const progress = (g: SavingsGoal) => (g.targetAmount > 0 ? g.currentAmount / g.targetAmount : 0);
  return goals
    .filter((g) => g.status === 'active')
    .sort((a, b) => progress(b) - progress(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, n);
}

export interface DebtOverview {
  owedToYou: number;
  youOwe: number;
  next: { kind: 'debt' | 'installment'; id: string; date: string; overdue: boolean } | null;
}

/**
 * `convert` turns a debt's remaining amount into the base currency (the debts screen uses
 * `convertAmount(..., userCurrency, rates)`).
 * `next` is the earliest due date among unpaid debts with a due date and active plans, overdue
 * ones included (an overdue item beats a future one).
 */
export function debtOverview(
  lent: DebtSummary[],
  borrowed: DebtSummary[],
  plans: InstallmentPlan[],
  today: Date,
  convert: (amount: number, currencyCode: string) => number,
): DebtOverview {
  const total = (list: DebtSummary[]) =>
    list.reduce((sum, d) => sum + convert(d.remainingAmount, d.currencyCode), 0);

  const todayStr = toDateInputValue(today);
  const candidates: NonNullable<DebtOverview['next']>[] = [];
  for (const d of [...lent, ...borrowed]) {
    if (d.status === 'paid' || !d.dueDate) continue;
    const date = debtDueDay(d.dueDate);
    candidates.push({ kind: 'debt', id: d.id, date, overdue: date < todayStr });
  }
  for (const p of plans) {
    if (p.status !== 'active' || !p.nextDueDate) continue;
    candidates.push({ kind: 'installment', id: p.id, date: p.nextDueDate, overdue: p.nextDueDate < todayStr });
  }
  candidates.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return { owedToYou: total(lent), youOwe: total(borrowed), next: candidates[0] ?? null };
}

export function nextRenewals(subs: UserSubscription[], today: Date, n = 3): UserSubscription[] {
  const todayStr = toDateInputValue(today);
  return subs
    .filter((s) => s.isActive && s.nextRenewalDate >= todayStr)
    .sort((a, b) => (a.nextRenewalDate < b.nextRenewalDate ? -1 : a.nextRenewalDate > b.nextRenewalDate ? 1 : 0))
    .slice(0, n);
}

/** Items still on the cooling-off list (waiting or ready), soonest reminder first. */
export function wishlistPreview(items: WishlistItem[], n = 2): WishlistItem[] {
  return items
    .filter((i) => i.status === 'WAITING' || i.status === 'READY')
    .sort((a, b) => (a.remindAt < b.remindAt ? -1 : a.remindAt > b.remindAt ? 1 : 0))
    .slice(0, n);
}

/** `YYYY-MM-DD` -> a short local day and month ("5 Dec"); the raw string if it does not parse. */
export function formatPlanDay(value: string, locale: string): string {
  const date = fromDateInputValue(value, new Date(2000, 0, 1, 12));
  if (!date) return value;
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

/** `anchorDay` null = calendar month (`useFinancialMonth().anchorDay`). */
export function closeOutEmphasised(today: Date, anchorDay: number | null): boolean {
  return isInMonthEndWindow(today, anchorDay);
}
