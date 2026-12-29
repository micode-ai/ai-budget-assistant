import type {
  DebtSummary,
  GroupSummary,
  InstallmentPlan,
  PurchaseRequest,
  SavingsGoal,
  ShoppingList,
  ShoppingListItem,
  UserSubscription,
  WishlistItem,
} from '@budget/shared-types';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { isInMonthEndWindow } from '@/features/forYou/forYouRules';
import type { PlanSectionId } from './planSections';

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
    // Advance payments for a service are bills, not debts.
    if (p.status !== 'active' || !p.nextDueDate || p.service) continue;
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

/**
 * The active list's first unchecked items, in list order. `items` is the shopping-list store's
 * `items` (already the active list's). The name is what the list screen shows (`rawLabel`).
 */
/**
 * The list the Plan shopping section shows, resolved from THIS account's loaded lists: the active
 * list if it is one of them, else the default list, else the first (the fallback `addItem` uses).
 * `activeListId` is one device-wide pointer shared by every account, and `hydrate` re-points it
 * only after the push and pull, so right after an account switch it still names the previous
 * account's list while the lists are already stamped as loaded; reading the store's `items`
 * then would draw "empty" over a list that has items.
 */
export function planShoppingList(lists: ShoppingList[], activeListId: string | null): ShoppingList | null {
  return lists.find((l) => l.id === activeListId) ?? lists.find((l) => l.isDefault) ?? lists[0] ?? null;
}

export function shoppingRows(items: ShoppingListItem[], max = 3): { id: string; name: string }[] {
  return items
    .filter((i) => !i.isChecked)
    .slice(0, max)
    .map((i) => ({ id: i.id, name: i.rawLabel || i.canonicalName || '' }));
}

export interface PurchaseRequestRow {
  id: string;
  title: string;
  amount: number;
  currency: string;
  /** Pending, not created by me, and I have not voted yet. */
  awaitingMyVote: boolean;
}

/**
 * Pending requests only: the ones awaiting my vote (not mine, no vote of mine) first, then the
 * rest; newest first inside each group. `userId` null = nobody's vote is known to be awaited.
 */
export function purchaseRequestRows(
  requests: PurchaseRequest[],
  userId: string | null | undefined,
  max = 3,
): PurchaseRequestRow[] {
  const awaiting = (r: PurchaseRequest) =>
    !!userId && r.createdByUserId !== userId && !(r.votes ?? []).some((v) => v.userId === userId);
  return requests
    .filter((r) => r.status === 'PENDING')
    .map((r) => ({ r, mine: awaiting(r) }))
    .sort((a, b) => {
      if (a.mine !== b.mine) return a.mine ? -1 : 1;
      if (a.r.createdAt !== b.r.createdAt) return a.r.createdAt > b.r.createdAt ? -1 : 1;
      return a.r.id < b.r.id ? -1 : a.r.id > b.r.id ? 1 : 0;
    })
    .slice(0, max)
    .map(({ r, mine }) => ({
      id: r.id,
      title: r.title,
      amount: r.amount,
      currency: r.currency,
      awaitingMyVote: mine,
    }));
}

export interface GroupRow {
  id: string;
  name: string;
  emoji: string | null;
  currencyCode: string;
  /** My balance in the group's currency: positive = owed to me, negative = I owe. */
  balance?: number;
}

/** Active groups in the store's order (archived ones are history, not plans), with my balance. */
export function groupRows(groups: GroupSummary[], max = 3): GroupRow[] {
  return groups
    .filter((g) => g.status === 'active')
    .slice(0, max)
    .map((g) => ({
      id: g.id,
      name: g.name,
      emoji: g.emoji,
      currencyCode: g.currencyCode,
      balance: g.myBalance,
    }));
}

/**
 * Whether this account has a pending purchase request — the same question the server's
 * `pending-count` answers (`status: 'PENDING'` in the account), asked of the request list Plan
 * already loads and stamps per account. Deliberately NOT `purchaseRequestStore.pendingCount`: that
 * number carries no account and survives an account switch, so it could put one shared account's
 * dot on another. `false` until the list is loaded for the current account.
 */
export function hasPendingPurchaseRequests(requests: PurchaseRequest[], loadedForCurrentAccount: boolean): boolean {
  return loadedForCurrentAccount && requests.some((r) => r.status === 'PENDING');
}

/** Whether a section header carries the attention dot: only purchase requests, when one is pending. A dot, never a count. */
export function planSectionAttention(id: PlanSectionId, input: { purchaseRequestsPending: boolean }): boolean {
  return id === 'purchase-requests' && input.purchaseRequestsPending;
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
