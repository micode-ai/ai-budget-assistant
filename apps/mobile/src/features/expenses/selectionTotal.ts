import type { Expense } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';

export interface SelectionTotal {
  count: number;
  /** Sum of the selected spend, in the display currency. */
  spent: number;
  /** True when any figure was converted, or a row had to be left out for want of a rate. */
  approximate: boolean;
}

/**
 * Running total of a multi-select. Split-receivable rows are counted but add nothing
 * (the receipt already carries the money, as in every spend total); debt rows are
 * summed. A row whose currency has no rate is skipped and flags `approximate` —
 * never summed raw into another currency.
 */
export function summariseSelection(
  expenses: Expense[],
  selectedIds: Set<string>,
  baseCurrency: string,
  rates: Record<string, number>,
): SelectionTotal {
  let count = 0;
  let spent = 0;
  let approximate = false;
  for (const e of expenses) {
    if (!selectedIds.has(e.id)) continue;
    count += 1;
    if (e.isSplitReceivable) continue;
    if (e.currencyCode === baseCurrency) {
      spent += e.amount;
      continue;
    }
    const from = rates[e.currencyCode];
    const to = rates[baseCurrency];
    approximate = true;
    if (!from || !to) continue;
    spent += (e.amount / from) * to;
  }
  return { count, spent, approximate };
}

/** `copyText` is the bare formatted figure; `label` adds the "≈" when approximate. */
export function formatSelectionTotal(total: SelectionTotal, baseCurrency: string) {
  const copyText = formatCurrency(total.spent, baseCurrency);
  return { copyText, label: total.approximate ? `≈ ${copyText}` : copyText };
}
