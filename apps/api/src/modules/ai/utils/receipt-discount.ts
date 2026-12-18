/**
 * Post-processing for OCR'd receipts: per-line and basket discounts.
 *
 * `totalPrice` on a receipt line is the value printed on the product line —
 * the shelf price, BEFORE any discount printed beneath it. A discount that
 * belongs to one product lives on that line as `lineDiscount` (money off it);
 * the receipt-level `discount` is the sum of ALL discounts, per-line ones
 * included, so `Σ lineDiscount ≤ discount` and the basket-only part is the
 * difference. The price history and the inflation index read the shelf price
 * and never look at `lineDiscount`; the item list shows both prices.
 *
 * Two sources of a per-line discount:
 *  1. the model's own `lineDiscount` on the item (asked for since ABA-986);
 *  2. a discount the model emitted as its own NEGATIVE line item
 *     ("OPUST PIWO HEINEKEN -8.00", "Rabat -2,00"). Those are pulled out of the
 *     list and attached to the product printed directly ABOVE them — that is
 *     where Polish receipts print them. Coupons and summary lines ("Lidl Plus
 *     kupon", "OPUSTY ŁĄCZNIE", "zaoszczędzono") are basket discounts.
 *
 * Nothing here touches the paid total (`amount` comes from the OCR `total`).
 */

import { reconciliationGapPct, type ReconcilableReceipt } from './receipt-reconcile';

// Discount/coupon labels across the languages we see on receipts. Matched only on
// NEGATIVE lines, so a positive product that happens to contain one of these stems
// (e.g. a brand name) is never misclassified.
const DISCOUNT_LABEL =
  /(rabat|opust|upust|zni[żz]k|obni[żz]k|promocj|kupon|coupon|voucher|gutschein|descuento|sconto|remise|zaoszczędzono|zaoszczędził|saved|скидк|знижк|savings)/i;

// A discount line that belongs to the whole receipt, never to the product above it:
// a coupon, or a line summing other discounts.
const BASKET_LABEL =
  /(kupon|coupon|voucher|gutschein|bon\b|łącznie|lacznie|razem|suma|zaoszczędz|zaoszczedz|saved|savings|total|итого|всього)/i;

export interface DiscountLineItem {
  description?: string | null;
  totalPrice: number;
  lineDiscount?: number | null;
}

const cents = (value: number): number => Math.round(value * 100);
const fromCents = (value: number): number => value / 100;

/**
 * A line is a discount line when its amount is negative AND it carries a discount label.
 * The negative-amount gate is the safety net: real products always have a positive price,
 * so nothing legitimate is ever pulled from the list.
 */
export function isDiscountLine(item: DiscountLineItem): boolean {
  if (!(Number(item.totalPrice) < 0)) return false;
  return DISCOUNT_LABEL.test(item.description ?? '');
}

/** A discount line that belongs to the basket rather than to the line above it. */
export function isBasketDiscountLine(item: DiscountLineItem): boolean {
  return BASKET_LABEL.test(item.description ?? '');
}

/**
 * Clamp each line's discount to `0 < lineDiscount ≤ totalPrice`; anything else is
 * removed (null from the model, a negative, NaN). A discount larger than the line
 * is cut to the line — the excess stays in the receipt discount, i.e. the basket.
 */
export function normalizeLineDiscounts<T extends DiscountLineItem>(items: T[]): T[] {
  return items.map((it) => {
    const raw = Math.abs(Number(it.lineDiscount));
    const price = Number(it.totalPrice);
    const { lineDiscount: _drop, ...rest } = it;
    if (!Number.isFinite(raw) || raw <= 0 || !Number.isFinite(price) || price <= 0) return rest as T;
    return { ...rest, lineDiscount: fromCents(Math.min(cents(raw), cents(price))) } as T;
  });
}

/**
 * Split items into real products (kept) and discount lines (removed). A discount
 * line printed directly under a product — or under another discount line that
 * was itself attached to that product — goes onto that product's `lineDiscount`
 * (the larger of what the model already set and the pulled sum, since both
 * describe the same money). Everything else is basket.
 *
 * The receipt discount becomes the larger of the model's own and the sum of every
 * pulled line, so the lines restore discounts the model left out of it without
 * double-counting the ones it already summed.
 */
export function extractReceiptDiscounts<T extends DiscountLineItem>(
  items: T[],
  existingDiscount: number | null,
): { items: T[]; discount: number | null; removedCount: number } {
  const products: T[] = [];
  const pulledCents: number[] = [];
  let fromLinesCents = 0;
  let removedCount = 0;
  // Index into `products` of the product the next discount line would belong to.
  let target: number | null = null;

  for (const it of items) {
    if (!isDiscountLine(it)) {
      products.push({ ...it });
      pulledCents.push(0);
      target = products.length - 1;
      continue;
    }
    const amount = Math.abs(cents(Number(it.totalPrice)));
    fromLinesCents += amount;
    removedCount += 1;
    if (target !== null && !isBasketDiscountLine(it)) {
      pulledCents[target] += amount;
    } else {
      target = null;
    }
  }

  const withLines = products.map((p, i) => {
    if (pulledCents[i] === 0) return p;
    const existing = Number.isFinite(Number(p.lineDiscount)) ? Math.abs(cents(Number(p.lineDiscount))) : 0;
    return { ...p, lineDiscount: fromCents(Math.max(existing, pulledCents[i])) };
  });

  const discount =
    fromLinesCents > 0
      ? fromCents(Math.max(cents(existingDiscount ?? 0), fromLinesCents))
      : existingDiscount;

  return { items: normalizeLineDiscounts(withLines), discount, removedCount };
}

/**
 * The last word on per-line discounts, run on the final reading.
 *
 * The invariant is `Σ lineDiscount ≤ discount`. When the line discounts exceed
 * the receipt discount, they are believed only if the receipt reconciles with
 * their sum as its discount (the model read the rows but under-read the footer);
 * otherwise they are dropped — the shape of a model inventing promotions, or of
 * lines whose values are already net — and the receipt reads as it did before
 * per-line discounts existed.
 */
export function reconcileLineDiscounts<T extends DiscountLineItem>(
  receipt: ReconcilableReceipt & { items?: T[] | null },
  tolerancePct: number,
): { items: T[]; discount: number | null } {
  const items = receipt.items ?? [];
  const discount = typeof receipt.discount === 'number' && receipt.discount > 0 ? receipt.discount : null;
  const sumCents = items.reduce((s, it) => s + (Number(it.lineDiscount) > 0 ? cents(Number(it.lineDiscount)) : 0), 0);
  if (sumCents === 0 || sumCents <= cents(discount ?? 0) + 1) return { items, discount };

  const raised = fromCents(sumCents);
  const gap = reconciliationGapPct({ ...receipt, items, discount: raised });
  if (gap !== null && gap <= tolerancePct) return { items, discount: raised };

  return {
    items: items.map(({ lineDiscount: _drop, ...rest }) => rest as T),
    discount,
  };
}

/** Σ lineDiscount over a receipt's lines, rounded to cents. */
export function sumLineDiscounts(items: ReadonlyArray<{ lineDiscount?: number | null }>): number {
  return fromCents(items.reduce((s, it) => s + (Number(it.lineDiscount) > 0 ? cents(Number(it.lineDiscount)) : 0), 0));
}
