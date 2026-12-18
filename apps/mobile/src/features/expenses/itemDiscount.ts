/**
 * ABA-986: a receipt line's own discount.
 *
 * `totalPrice` is the line's printed (shelf) value; `lineDiscount` is money off
 * that line, printed as a "Rabat" / "Opust" row beneath it. The line was paid
 * `totalPrice − lineDiscount`. The receipt discount (`Expense.discountAmount`)
 * sums every discount, line ones included, so Σ lineDiscount ≤ discountAmount
 * and the rest is a basket discount (a coupon) that belongs to no line.
 *
 * The price history and the inflation index read the shelf price; these helpers
 * only decide what a line shows and how a hand edit moves the receipt.
 */

const cents = (value: number): number => Math.round(value * 100);

interface PricedLine {
  totalPrice: number | string;
  lineDiscount?: number | string | null;
}

/** The line's discount clamped to `(0, totalPrice]`, or null when it has none. */
export function lineDiscountOf(item: PricedLine): number | null {
  const discount = Math.abs(Number(item.lineDiscount));
  const price = Number(item.totalPrice);
  if (!Number.isFinite(discount) || discount <= 0 || !Number.isFinite(price) || price <= 0) return null;
  const clamped = Math.min(cents(discount), cents(price));
  return clamped > 0 ? clamped / 100 : null;
}

/** What the line was paid: shelf price minus its own discount, never below zero. */
export function itemNetPrice(item: PricedLine): number {
  const price = Number(item.totalPrice);
  if (!Number.isFinite(price) || price <= 0) return 0;
  return (cents(price) - cents(lineDiscountOf(item) ?? 0)) / 100;
}

export interface ItemDiscountSummary {
  /** Σ shelf prices. */
  gross: number;
  /** Σ line discounts. */
  lineDiscounts: number;
  /** The part of the receipt discount that belongs to no line (coupons). */
  basketDiscount: number;
  /** Every discount on the receipt: lines + basket. */
  totalDiscount: number;
}

/**
 * The totals row under a receipt's item list. `null` when there is nothing to
 * say — no line discount and no receipt discount — so a receipt without
 * discounts looks exactly as it did before.
 */
export function summarizeItemDiscounts(
  items: ReadonlyArray<PricedLine>,
  receiptDiscount: number | string | null | undefined,
): ItemDiscountSummary | null {
  const grossCents = items.reduce((s, i) => s + Math.max(0, cents(Number(i.totalPrice) || 0)), 0);
  const lineCents = items.reduce((s, i) => s + cents(lineDiscountOf(i) ?? 0), 0);
  const receiptCents = Math.max(0, cents(Number(receiptDiscount) || 0));
  const totalCents = Math.max(receiptCents, lineCents);
  if (totalCents === 0 || grossCents === 0) return null;
  return {
    gross: grossCents / 100,
    lineDiscounts: lineCents / 100,
    basketDiscount: (totalCents - lineCents) / 100,
    totalDiscount: totalCents / 100,
  };
}

/**
 * The receipt discount to save: never below Σ line discounts. `null` when there
 * is no discount at all.
 */
export function receiptDiscountWithLines(
  receiptDiscount: number | null | undefined,
  items: ReadonlyArray<PricedLine>,
): number | null {
  const lineCents = items.reduce((s, i) => s + cents(lineDiscountOf(i) ?? 0), 0);
  const total = Math.max(Math.max(0, cents(Number(receiptDiscount) || 0)), lineCents);
  return total > 0 ? total / 100 : null;
}

/**
 * How a hand edit of one line moves the receipt's discount and amount.
 *
 * A line discount the receipt discount already holds is only MOVED onto the
 * line — a scan that left a "Rabat" on the basket; the total does not change.
 * Only the part of Σ line discounts above the receipt discount is new money
 * off: the discount rises by it and the amount falls by it. A shelf-price change
 * moves the amount by its delta (ABA-886), a deleted line by its shelf price.
 * The receipt discount is never lowered — it is the receipt footer's figure,
 * and a deleted line's discount simply goes back to the basket.
 *
 * Mirrors `ExpensesService.applyItemDiscountChange` on the server.
 */
export function receiptAfterLineEdit(args: {
  amount: number;
  receiptDiscount: number | null | undefined;
  /** The line before the edit, or null for a new line. */
  before: PricedLine | null;
  /** The line after the edit, or null for a deleted line. */
  after: PricedLine | null;
  /** Σ line discounts of the OTHER lines of the receipt. */
  otherLineDiscounts: number;
}): { amount: number; receiptDiscount: number | null } {
  const { before, after } = args;
  const grossDelta = cents(Number(after?.totalPrice ?? 0) || 0) - cents(Number(before?.totalPrice ?? 0) || 0);
  let discountCents = Math.max(0, cents(Number(args.receiptDiscount) || 0));
  let amountCents = cents(args.amount) + grossDelta;

  if (after !== null) {
    const linesCents = cents(args.otherLineDiscounts) + cents(lineDiscountOf(after) ?? 0);
    const excess = Math.max(0, linesCents - discountCents);
    discountCents += excess;
    amountCents -= excess;
  }

  return {
    amount: Math.max(0, amountCents) / 100,
    receiptDiscount: discountCents > 0 ? discountCents / 100 : null,
  };
}

/**
 * "Read item discounts" on a receipt saved before ABA-986: pair the discounted
 * lines of a fresh scan with the expense's EXISTING lines, so only their
 * `lineDiscount` is written — names, categories, children and the total stay.
 *
 * A scanned line pairs with an existing line of the same shelf price (to the
 * cent) that has no discount yet, preferring the same description, then the
 * same position. A scanned discount with no such line is skipped and counted:
 * guessing would put a discount on the wrong product.
 */
export function matchScannedLineDiscounts(
  existing: ReadonlyArray<{ id: string; description: string; totalPrice: number; lineDiscount?: number | null; sortOrder?: number }>,
  scanned: ReadonlyArray<{ description: string; totalPrice: number; lineDiscount?: number | null }>,
): { updates: { itemId: string; lineDiscount: number }[]; unmatched: number } {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const lines = [...existing].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const taken = new Set<string>();
  const updates: { itemId: string; lineDiscount: number }[] = [];
  let unmatched = 0;

  scanned.forEach((line, index) => {
    const discount = lineDiscountOf(line);
    if (discount == null) return;
    const price = cents(Number(line.totalPrice));
    const candidates = lines.filter(
      (l) => !taken.has(l.id) && cents(Number(l.totalPrice)) === price && lineDiscountOf(l) == null,
    );
    const pick =
      candidates.find((l) => norm(l.description) === norm(line.description)) ??
      candidates.find((l) => lines.indexOf(l) === index) ??
      candidates[0];
    if (!pick) {
      unmatched += 1;
      return;
    }
    taken.add(pick.id);
    updates.push({ itemId: pick.id, lineDiscount: discount });
  });

  return { updates, unmatched };
}
