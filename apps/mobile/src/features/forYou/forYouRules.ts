import { financialMonth } from '@budget/shared-utils';
import type { UsageProbe } from '../catalog/featureRegistry';
import { addDays } from './selectForYou';
import { FOR_YOU_SNOOZE_DAYS, FOR_YOU_GAP_DAYS, MONTH_END_WINDOW_DAYS } from './forYouConstants';

export type ForYouTrigger =
  | { probe: UsageProbe }
  | { condition: 'multipleAccounts' | 'sharedAccount' }
  | { monthEnd: true };

/** `id` is permanent: it is persisted and keys the i18n copy. */
export interface ForYouRule {
  id: string;
  featureId: string;
  trigger: ForYouTrigger;
}

/** Priority order = array order. */
export const FOR_YOU_RULES: readonly ForYouRule[] = [
  { id: 'price-check', featureId: 'receipt-price-check', trigger: { probe: 'receiptExpenses' } },
  { id: 'inflation', featureId: 'inflation-index', trigger: { probe: 'receiptExpenses' } },
  { id: 'installments', featureId: 'installments', trigger: { probe: 'debts' } },
  { id: 'all-accounts', featureId: 'all-accounts', trigger: { condition: 'multipleAccounts' } },
  { id: 'rate-alerts', featureId: 'rate-alerts', trigger: { probe: 'multiCurrencyExpenses' } },
  { id: 'subscriptions', featureId: 'subscriptions', trigger: { probe: 'recurringExpenses' } },
  { id: 'purchase-requests', featureId: 'purchase-requests', trigger: { condition: 'sharedAccount' } },
  { id: 'basket-compare', featureId: 'basket-compare', trigger: { probe: 'shoppingItems' } },
  { id: 'real-salary', featureId: 'real-salary', trigger: { probe: 'incomes' } },
  { id: 'close-out', featureId: 'close-out', trigger: { monthEnd: true } },
];

export { FOR_YOU_SNOOZE_DAYS, FOR_YOU_GAP_DAYS, MONTH_END_WINDOW_DAYS };

function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Last MONTH_END_WINDOW_DAYS calendar days of the financial month, end day inclusive. */
export function isInMonthEndWindow(now: Date, anchorDay: number | null): boolean {
  const endDay = localDay(financialMonth(now, anchorDay).end);
  const today = localDay(now);
  const windowStart = addDays(endDay, -(MONTH_END_WINDOW_DAYS - 1));
  return today >= windowStart && today <= endDay;
}
