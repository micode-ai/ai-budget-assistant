/**
 * H9 — "a monthly repeating charge → track it as a subscription". The server finds the merchants
 * charged monthly that are not tracked (`ContextHintsResponse.recurringCandidates`, silent on an
 * encrypted account); this module decides which candidate a surface offers. Suggest-only: the
 * action opens `/subscriptions/new` prefilled, and the user saves.
 *
 * Pure: no store or API import.
 */
import type { ContextHintsResponse, Currency, Expense, RecurringCandidate, UserSubscription } from '@budget/shared-types';
import { SUPPORTED_CURRENCIES } from '@budget/shared-utils';

const merchantKeyOf = (s: string | null | undefined): string => (s ?? '').trim().toLowerCase();

/**
 * The candidates of the answer stamped for `accountId` only, minus every candidate whose merchant
 * already has an ACTIVE tracked subscription of that name. The server excludes those too, but its
 * cache can lag a subscription created a moment ago by up to 600 s — the device list is fresher.
 * A missing field (an older API) is no candidates.
 */
export function liveRecurringCandidates(
  data: ContextHintsResponse | null,
  accountId: string | null,
  tracked: readonly UserSubscription[],
): RecurringCandidate[] {
  if (!data || !accountId || data.accountId !== accountId) return [];
  const candidates = (data as Partial<ContextHintsResponse>).recurringCandidates ?? [];
  if (candidates.length === 0) return [];
  const trackedKeys = new Set(tracked.filter((s) => s.isActive).map((s) => merchantKeyOf(s.name)));
  return candidates.filter((c) => !trackedKeys.has(c.merchantKey));
}

/** The expense detail: the candidate charged by this expense's merchant, in its currency. */
export function recurringHintForExpense(
  candidates: readonly RecurringCandidate[],
  e: { merchant?: Expense['merchant']; currencyCode?: string },
): RecurringCandidate | null {
  const key = merchantKeyOf(e.merchant);
  if (!key || !e.currencyCode) return null;
  return candidates.find((c) => c.merchantKey === key && c.currencyCode === e.currencyCode) ?? null;
}

/**
 * The `/subscriptions/new` route params: the merchant's display name, the latest charge and ITS
 * currency (not the display currency — a EUR charge is tracked in EUR).
 */
export function subscriptionNewParams(c: RecurringCandidate): {
  name: string;
  amount: string;
  detectedFrom: string;
  currencyCode: string;
} {
  return { name: c.merchant, amount: c.amount.toFixed(2), detectedFrom: c.merchant, currencyCode: c.currencyCode };
}

/** `/subscriptions/new`'s `currencyCode` param: accepted only when it is a supported code. */
export function parseSubscriptionCurrencyParam(v: unknown): Currency | null {
  if (typeof v !== 'string') return null;
  return SUPPORTED_CURRENCIES.some((c) => c.code === v) ? (v as Currency) : null;
}
