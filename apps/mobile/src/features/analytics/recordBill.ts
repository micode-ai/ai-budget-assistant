import { router } from 'expo-router';
import type { BillRecordPrefill } from '@budget/shared-types';

/** Opens the create form prefilled from the last payment of a recurring series and attached to it. */
export function recordBill(p: BillRecordPrefill): void {
  const params: Record<string, string> = {
    amount: String(p.amount),
    currencyCode: p.currencyCode,
    recurringId: p.recurringId,
    recurringPeriod: p.recurringPeriod,
  };
  if (p.description) params.description = p.description;
  if (p.merchant) params.merchant = p.merchant;
  if (p.categoryId) params.categoryId = p.categoryId;
  router.push({ pathname: '/expense/new', params } as never);
}
