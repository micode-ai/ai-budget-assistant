import type { Category, Expense, RecurringPeriod } from '@budget/shared-types';

/** The subset of the create form's prefill this helper reads and fills. */
export interface RecurringPrefillInput {
  amount?: string;
  description?: string;
  merchant?: string;
  categoryId?: string;
  currencyCode?: string;
  recurringId?: string;
  recurringPeriod?: string;
  recurringEndsOn?: string;
}

const PERIODS: RecurringPeriod[] = ['weekly', 'monthly', 'yearly'];

export function parseRecurringPeriod(value: string | undefined): RecurringPeriod | undefined {
  return PERIODS.find((p) => p === value);
}

/** A server category id may be the local row's id OR its clientId; return the local id. */
export function resolveLocalCategoryId(
  categoryId: string | undefined,
  categories: Pick<Category, 'id' | 'clientId'>[],
): string | undefined {
  if (!categoryId) return undefined;
  const hit = categories.find((c) => c.id === categoryId || c.clientId === categoryId);
  return hit ? hit.id : categoryId;
}

/**
 * Fills the gaps of a prefill that names an existing series. Explicit fields win; missing ones
 * come from the latest-DATED live expense of that series (the template, as on the server). With no
 * such expense (web, not loaded) the prefill is returned as is, still attached to the series.
 */
export function resolveRecurringPrefill<T extends RecurringPrefillInput>(
  initial: T | undefined,
  expenses: Pick<
    Expense,
    'recurringId' | 'recurringEndsOn' | 'date' | 'isDeleted' | 'amount' | 'currencyCode' | 'description' | 'merchant' | 'categoryId'
  >[],
  categories: Pick<Category, 'id' | 'clientId'>[],
): T | undefined {
  if (!initial?.recurringId) return initial;
  let latest: (typeof expenses)[number] | undefined;
  for (const e of expenses) {
    if (e.recurringId !== initial.recurringId || e.isDeleted) continue;
    if (!latest || new Date(e.date).getTime() > new Date(latest.date).getTime()) latest = e;
  }
  const categoryId = initial.categoryId || latest?.categoryId;
  return {
    ...initial,
    amount: initial.amount || (latest ? String(latest.amount) : undefined),
    currencyCode: initial.currencyCode || latest?.currencyCode,
    description: initial.description || latest?.description || undefined,
    merchant: initial.merchant || latest?.merchant || undefined,
    categoryId: resolveLocalCategoryId(categoryId, categories),
    recurringEndsOn: latest?.recurringEndsOn ?? undefined,
  };
}

/** Reuse the series id when the form was opened for one; a fresh series only otherwise. */
export function pickRecurringId(
  initialRecurringId: string | undefined,
  isRecurring: boolean,
  generate: () => string,
): string | undefined {
  if (!isRecurring) return undefined;
  return initialRecurringId || generate();
}

export function recurringRouteParams(recurringId: string, recurringPeriod: string) {
  return { recurringId, recurringPeriod };
}
