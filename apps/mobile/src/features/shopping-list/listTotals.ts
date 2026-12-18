import type { ShoppingListItem } from '@budget/shared-types';

type PricedItem = Pick<ShoppingListItem, 'quantity' | 'unitPrice' | 'isChecked'>;

export interface ShoppingListTotals {
  /** Sum of price × quantity over every priced item. */
  total: number;
  /** Same, over unchecked items only — what is still to be paid. */
  remaining: number;
  /** Items with no price, so the caller can say the total is partial. */
  unpricedCount: number;
  /** False when no item has a price — nothing to show. */
  hasAnyPrice: boolean;
}

/** Rounds to cents so a sum of 0.1 + 0.2 reads as 0.3, not 0.30000000000000004. */
function toCents(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Line total for one item, or null when it has no price. */
export function lineTotal(item: Pick<ShoppingListItem, 'quantity' | 'unitPrice'>): number | null {
  if (item.unitPrice == null) return null;
  return toCents(item.unitPrice * item.quantity);
}

/**
 * Totals for one list. Pure — every item is priced in the account currency, so
 * the figures are plain sums with no conversion.
 */
export function computeShoppingListTotals(items: PricedItem[]): ShoppingListTotals {
  let total = 0;
  let remaining = 0;
  let unpricedCount = 0;
  let hasAnyPrice = false;
  for (const item of items) {
    const line = lineTotal(item);
    if (line == null) {
      unpricedCount++;
      continue;
    }
    hasAnyPrice = true;
    total += line;
    if (!item.isChecked) remaining += line;
  }
  return { total: toCents(total), remaining: toCents(remaining), unpricedCount, hasAnyPrice };
}

export type BudgetCapLevel = 'ok' | 'warn' | 'over';

export interface BudgetCapStatus {
  /** Ticked items' sum — already in the basket. */
  spent: number;
  /** Unticked items' sum — still to buy. */
  toBuy: number;
  /** cap − spent. Negative once the basket is over the cap. */
  left: number;
  /** cap − (spent + toBuy): what is left if everything on the list is bought. */
  projectedLeft: number;
  level: BudgetCapLevel;
  /** True when some items have no price, so every figure is a lower bound. */
  partial: boolean;
}

/** Share of the cap below which "left" turns amber. */
const WARN_FRACTION = 0.2;

/**
 * Compares a list with its trip cap. Returns null when there is no cap. Amber when
 * under 20% of the cap is left or the full list would exceed it; red once the
 * ticked items alone are over the cap.
 */
export function computeBudgetCapStatus(
  items: PricedItem[],
  cap: number | null | undefined,
): BudgetCapStatus | null {
  if (cap == null) return null;
  let spent = 0;
  let toBuy = 0;
  let partial = false;
  for (const item of items) {
    const line = lineTotal(item);
    if (line == null) {
      partial = true;
      continue;
    }
    if (item.isChecked) spent += line;
    else toBuy += line;
  }
  spent = toCents(spent);
  toBuy = toCents(toBuy);
  const left = toCents(cap - spent);
  const projectedLeft = toCents(cap - spent - toBuy);
  let level: BudgetCapLevel = 'ok';
  if (left < 0) level = 'over';
  else if (projectedLeft < 0 || left <= cap * WARN_FRACTION) level = 'warn';
  return { spent, toBuy, left, projectedLeft, level, partial };
}

/**
 * Parses what the user typed into the price field. Accepts a comma or a dot as
 * the decimal separator. Returns null for an empty field (clears the price) and
 * undefined for input that is not a valid non-negative amount.
 */
export function parsePriceInput(value: string): number | null | undefined {
  const trimmed = value.trim().replace(/\s/g, '');
  if (trimmed === '') return null;
  if (!/^\d+([.,]\d{0,2})?$/.test(trimmed)) return undefined;
  const n = parseFloat(trimmed.replace(',', '.'));
  return Number.isFinite(n) ? toCents(n) : undefined;
}
