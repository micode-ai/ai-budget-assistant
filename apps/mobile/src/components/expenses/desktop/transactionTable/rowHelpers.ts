import { formatDate } from '@budget/shared-utils';
import type { LedgerRow, DayGroup } from '@/features/expenses/desktopTable';

/**
 * Reads the shift-key state off whatever event shape actually reaches us.
 * RNW's `Pressable` fires `onPress` from a real DOM `click` for a mouse
 * activation, so `shiftKey` sits at the top level of the event React hands us.
 * Neither RN's `GestureResponderEvent` nor `PressableProps` know about
 * `shiftKey` (a web-only notion), so this reads through a loose cast. Falls
 * back to `nativeEvent.shiftKey` and then `false` so a keyboard (Enter-key)
 * activation never throws.
 */
export function readShiftKey(event: unknown): boolean {
  const e = event as { shiftKey?: boolean; nativeEvent?: { shiftKey?: boolean } } | null | undefined;
  return Boolean(e?.shiftKey ?? e?.nativeEvent?.shiftKey ?? false);
}

export function stopEventPropagation(event: unknown): void {
  (event as { stopPropagation?: () => void } | null | undefined)?.stopPropagation?.();
}

export function rowDescription(r: LedgerRow): string | undefined {
  return r.kind === 'expense' ? r.expense.description : r.income.description;
}
export function rowCategoryId(r: LedgerRow): string | undefined {
  return r.kind === 'expense' ? r.expense.categoryId : r.income.categoryId;
}
export function rowAttribution(r: LedgerRow): string | null {
  const name = r.kind === 'expense' ? r.expense.createdByUserName : r.income.createdByUserName;
  return name || null;
}
/** Short enough for the date column, with the year: a period can span several. */
export function formatRowDate(r: LedgerRow, locale: string): string {
  const date = r.kind === 'expense' ? r.expense.date : r.income.date;
  return formatDate(date, { day: '2-digit', month: '2-digit', year: '2-digit' }, locale);
}

/**
 * `groupByDay`'s `expenseSubtotal` is a plain sum across whatever currencies
 * that day's spend rows happen to use (see `desktopTable.ts`). In the common
 * case a day's expenses share one currency, so labelling the total with the
 * first spend row's currency is correct; a mixed-currency day is a known,
 * accepted imprecision inherited from that pure module.
 */
export function dominantCurrency(group: DayGroup, fallback: string): string {
  for (const r of group.rows) {
    if (r.kind === 'expense' && !r.expense.isSplitReceivable) return r.expense.currencyCode;
  }
  return fallback;
}

function parseIsoDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDayHeading(day: string, locale: string): string {
  return formatDate(parseIsoDay(day), { weekday: 'long', month: 'long', day: 'numeric' }, locale);
}
