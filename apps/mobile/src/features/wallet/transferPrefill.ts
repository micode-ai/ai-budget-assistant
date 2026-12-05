import type { Currency } from '@budget/shared-types';

/**
 * Optional starting values for the transfer form (`/wallet/transfer` route params). With
 * `mirrorExpenseId` + `mirrorIncomeId` (H8's "Edit before saving") the form records the transfer
 * through the mirror action, which also deletes those two entries. Without them it only prefills.
 */
export interface TransferPrefill {
  fromAccountId: string;
  toAccountId: string;
  /** Plain decimal string, as the amount field holds it. */
  amount: string;
  currencyCode: Currency;
  /** YYYY-MM-DD, a local calendar day. */
  date: string;
  mirrorExpenseId?: string;
  mirrorIncomeId?: string;
}

type RawParams = Partial<Record<keyof TransferPrefill, string | string[] | undefined>>;

const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v) || undefined;

/** Route params → a prefill, or `null` when they do not describe one (a plain visit). */
export function parseTransferPrefill(params: RawParams): TransferPrefill | null {
  const fromAccountId = one(params.fromAccountId);
  const toAccountId = one(params.toAccountId);
  const amount = one(params.amount);
  const currencyCode = one(params.currencyCode);
  const date = one(params.date);
  if (!fromAccountId || !toAccountId || !amount || !currencyCode || !date) return null;
  if (!/^\d+(\.\d+)?$/.test(amount) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const mirrorExpenseId = one(params.mirrorExpenseId);
  const mirrorIncomeId = one(params.mirrorIncomeId);
  return {
    fromAccountId,
    toAccountId,
    amount,
    currencyCode: currencyCode as Currency,
    date,
    ...(mirrorExpenseId && mirrorIncomeId ? { mirrorExpenseId, mirrorIncomeId } : {}),
  };
}

/** A prefill → route params (all strings). */
export function transferPrefillParams(p: TransferPrefill): Record<string, string> {
  const params: Record<string, string> = {
    fromAccountId: p.fromAccountId,
    toAccountId: p.toAccountId,
    amount: p.amount,
    currencyCode: p.currencyCode,
    date: p.date,
  };
  if (p.mirrorExpenseId && p.mirrorIncomeId) {
    params.mirrorExpenseId = p.mirrorExpenseId;
    params.mirrorIncomeId = p.mirrorIncomeId;
  }
  return params;
}
