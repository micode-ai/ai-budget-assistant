/**
 * "Biggest purchases" order, shared by the phone list and the desktop table.
 * Contract: docs/contracts/sort-transactions-by-amount.md.
 */
import { convertAmount } from '@/stores/exchangeRateStore';
import { isHiddenExpense } from './privateExpense';
import { groupByDay, type DayGroup, type LedgerRow } from './desktopTable';

export type TransactionSort = 'newest' | 'largest' | 'smallest';

export const TRANSACTION_SORTS: TransactionSort[] = ['newest', 'largest', 'smallest'];

export const SORT_LABEL_KEYS = {
  newest: 'expenses.sortNewest',
  largest: 'expenses.sortLargest',
  smallest: 'expenses.sortSmallest',
} as const;

export interface Sortable {
  amount: number;
  currencyCode: string;
  /** Somebody else's private expense: the amount is masked on screen. */
  hidden?: boolean;
}

/**
 * Orders by size in `baseCurrency`, so 5000 HUF does not outrank 100 EUR; a currency with no rate
 * counts as its own number, as the list's total does. Ties keep the input order (newest first).
 * Hidden rows go last both ways: their position would otherwise tell how big they are.
 * `newest` returns the input, which the store already orders.
 */
export function sortByAmount<T>(
  items: T[],
  sort: TransactionSort,
  read: (item: T) => Sortable,
  baseCurrency: string,
  rates: Record<string, number>,
): T[] {
  if (sort === 'newest') return items;
  const direction = sort === 'largest' ? -1 : 1;
  return items
    .map((item) => {
      const { amount, currencyCode, hidden } = read(item);
      return { item, hidden: !!hidden, size: Math.abs(convertAmount(amount, currencyCode, baseCurrency, rates)) };
    })
    .sort((a, b) => Number(a.hidden) - Number(b.hidden) || (a.hidden ? 0 : direction * (a.size - b.size)))
    .map((entry) => entry.item);
}

/**
 * What the desktop table draws. By date: day groups. By amount: one flat list over every row, with
 * no day headers (`flat`), so the biggest purchase of the whole period comes first.
 */
export function ledgerGroups(
  rows: LedgerRow[],
  key: 'date' | 'amount',
  dir: 'asc' | 'desc',
  baseCurrency: string,
  rates: Record<string, number>,
  currentUserId: string | undefined,
): { flat: boolean; groups: DayGroup[] } {
  if (key === 'date') {
    const groups = groupByDay(rows);
    return { flat: false, groups: dir === 'asc' ? groups.reverse() : groups };
  }
  // `rows` arrive as all expenses then all incomes; through the day groups ties stay newest first.
  const newestFirst = groupByDay(rows).flatMap((g) => g.rows);
  const sorted = sortByAmount(
    newestFirst,
    dir === 'desc' ? 'largest' : 'smallest',
    (r) =>
      r.kind === 'expense'
        ? { ...r.expense, hidden: isHiddenExpense(r.expense, currentUserId) }
        : r.income,
    baseCurrency,
    rates,
  );
  return { flat: true, groups: sorted.length ? [{ day: '', rows: sorted, expenseSubtotal: 0 }] : [] };
}
