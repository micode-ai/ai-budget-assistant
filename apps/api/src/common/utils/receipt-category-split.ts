/**
 * Groups a receipt's line items into category splits.
 *
 * The hard invariant: each returned amount is exact to the cent (correctly
 * rounded 2dp), and the group cent-values sum to the total's cent-value
 * exactly by integer construction. Note: re-summing the returned floats with
 * the `+` operator carries the usual IEEE-754 epsilon, so a consumer that needs
 * to compare a sum against the total must compare in cents (round to 2dp), not
 * via raw float equality.
 *
 * Why this matters: `analytics.service.ts` groups by splits *instead of* the
 * expense's own category but computes the period total from `expense.amount`,
 * so a split set that does not round to the amount silently stops the
 * breakdown adding up to the total and makes every percentage wrong. Each
 * individual amount being exact is what downstream code (Decimal columns,
 * DTOs, mobile mirror, formatters) actually needs.
 *
 * Pure: no I/O, no clock, no Prisma. Mirrored for the mobile client in
 * `packages/shared-utils/src/formatting/receipt-category-split.ts` — change one,
 * change the other. It cannot be a single shared import: the API has no build
 * step for workspace packages.
 */

export interface SplitInputItem {
  /** Position of the line on the receipt; carried through for explainability. */
  index: number;
  /** The line's total price, in the receipt's currency. */
  amount: number;
  /** Per-line discount for this item, if any. */
  lineDiscount?: number;
  categoryId: string | null;
  categoryName: string | null;
}

export interface ReceiptCategorySplit {
  categoryId: string;
  categoryName: string;
  amount: number;
  percentage: number;
  itemIndexes: number[];
}

export interface ReceiptSplitConfig {
  /** Max |Σitems − total| as a percentage of total before we refuse to split. */
  tolerancePct: number;
}

export const RECEIPT_SPLIT_DEFAULTS: ReceiptSplitConfig = { tolerancePct: 5 };

const toCents = (amount: number): number => Math.round(amount * 100);
const fromCents = (cents: number): number => Math.round(cents) / 100;
const isUsableAmount = (amount: number): boolean => Number.isFinite(amount) && amount > 0;

/**
 * The part of the receipt discount that belongs to no line (ABA-986).
 *
 * `discount` is the receipt's WHOLE discount — per-line ones included, the way
 * `Expense.discountAmount` and the OCR `discount` are defined — while the lines
 * are already taken net of their own `lineDiscount`. Subtracting the whole
 * discount from net lines took every line discount off twice.
 */
function basketDiscountCents(
  items: ReadonlyArray<{ lineDiscount?: number }>,
  discount: number | null | undefined,
): number {
  if (typeof discount !== 'number' || !Number.isFinite(discount) || discount <= 0) return 0;
  const lineCents = items.reduce((sum, i) => sum + (i.lineDiscount && i.lineDiscount > 0 ? toCents(i.lineDiscount) : 0), 0);
  return Math.max(0, toCents(discount) - lineCents);
}

/**
 * Do the receipt's lines add up to its total, within `tolerancePct`?
 *
 * Extracted from `buildCategorySplits` (ABA-642) with no behaviour change, so
 * the category split and the community-price scan attestation share one gate.
 * Compares in cents, on NET line prices (amount minus per-line discount):
 *
 *   |Σ net lines − basket discount + deposit − total| / total <= tolerancePct
 *
 * - A basket-level `discount` is taken off after the lines were priced: the
 *   lines keep their full price and only the total reflects it (a 25 on a 183
 *   Lidl basket reads as a 10% gap otherwise).
 * - A `deposit` (Polish `kaucja`) runs the other way: it is printed below the
 *   goods and included in the amount due, so the lines fall short by exactly
 *   that much.
 * Lines without a usable amount are ignored. Mirrored in
 * `packages/shared-utils/src/formatting/receipt-category-split.ts`.
 */
export function receiptTotalsReconcile(params: {
  items: Array<{ amount: number; lineDiscount?: number }>;
  total: number;
  discount?: number | null;
  deposit?: number | null;
  tolerancePct?: number;
}): boolean {
  const { items, total, discount, deposit } = params;
  const tolerancePct = params.tolerancePct ?? RECEIPT_SPLIT_DEFAULTS.tolerancePct;
  if (!Number.isFinite(total) || total <= 0) return false;
  const usable = items.filter((i) => isUsableAmount(i.amount));
  if (usable.length === 0) return false;

  const totalCents = toCents(total);
  const netItemsCents = usable.reduce((sum, i) => {
    const lineDiscountCents = i.lineDiscount ? toCents(i.lineDiscount) : 0;
    return sum + Math.max(0, toCents(i.amount) - lineDiscountCents);
  }, 0);
  const discountCents = basketDiscountCents(usable, discount);
  const depositCents =
    typeof deposit === 'number' && Number.isFinite(deposit) && deposit > 0 ? toCents(deposit) : 0;

  // Relative to the larger of the amount due and the lines (see reconciliationGapPct
  // in the API's receipt-reconcile.ts): a coupon receipt paying 86 for 1746 of goods
  // must not turn a 0.5 % misread into a 10 % gap.
  const gapPct =
    (Math.abs(netItemsCents - discountCents + depositCents - totalCents) / Math.max(totalCents, netItemsCents)) * 100;
  return gapPct <= tolerancePct;
}

export function buildCategorySplits(params: {
  items: SplitInputItem[];
  total: number;
  /**
   * A discount the shop applied to the basket as a whole, if the receipt
   * reported one. Positive. See the tolerance check below for why it matters.
   */
  discount?: number | null;
  /**
   * Returnable-packaging deposits (Polish `kaucja`), if the receipt reported
   * them. Positive. The mirror image of `discount`: money the customer paid
   * that no line item can ever account for.
   */
  deposit?: number | null;
  /**
   * The category the deposit belongs to, when it should be shown as its own
   * group rather than left in the residual. `categoryId` may be a real id or
   * the caller's `proposed:<name>` sentinel — this function only uses it as a
   * grouping key and never interprets it.
   */
  depositGroup?: { categoryId: string; categoryName: string } | null;
  config?: ReceiptSplitConfig;
}): ReceiptCategorySplit[] {
  const { items, total, discount, deposit, depositGroup } = params;
  const config = params.config ?? RECEIPT_SPLIT_DEFAULTS;

  if (!Number.isFinite(total) || total <= 0) return [];

  const usable = items.filter((i) => isUsableAmount(i.amount));
  if (usable.length === 0) return [];

  const totalCents = toCents(total);

  // Every line counts toward the tolerance check, assigned or not: an
  // unassigned line's money is still part of this receipt. The arithmetic
  // (net prices, basket discount, deposit) lives in receiptTotalsReconcile so
  // the community-price scan attestation (ABA-642) applies the SAME gate.
  if (!receiptTotalsReconcile({ items: usable, total, discount, deposit, tolerancePct: config.tolerancePct })) {
    return [];
  }

  // The basket discount is spread across the groups below (it is money off the
  // lines); the deposit only feeds its own group and is never spread.
  const netItemsCents = usable.reduce((sum, i) => {
    const lineDiscountCents = i.lineDiscount ? toCents(i.lineDiscount) : 0;
    return sum + Math.max(0, toCents(i.amount) - lineDiscountCents);
  }, 0);
  const discountCents = basketDiscountCents(usable, discount);
  const depositCents =
    typeof deposit === 'number' && Number.isFinite(deposit) && deposit > 0 ? toCents(deposit) : 0;

  const groups = new Map<string, { categoryName: string; cents: number; itemIndexes: number[] }>();
  for (const line of usable) {
    if (!line.categoryId) continue;
    const group = groups.get(line.categoryId) ?? {
      categoryName: line.categoryName ?? '',
      cents: 0,
      itemIndexes: [],
    };
    // Use net price (gross minus per-line discount) for each line
    const amountCents = toCents(line.amount);
    const lineDiscountCents = line.lineDiscount ? toCents(line.lineDiscount) : 0;
    const netCents = Math.max(0, amountCents - lineDiscountCents);
    group.cents += netCents;
    group.itemIndexes.push(line.index);
    groups.set(line.categoryId, group);
  }

  // A deposit counts as a category of its own, which is what lets a receipt
  // that is otherwise entirely groceries split at all.
  const depositSplit =
    depositCents > 0 && depositGroup
      ? { categoryId: depositGroup.categoryId, categoryName: depositGroup.categoryName, cents: depositCents }
      : null;

  if (groups.size + (depositSplit ? 1 : 0) < 2) return [];

  const ordered = Array.from(groups.entries())
    .map(([categoryId, group]) => ({ categoryId, ...group }))
    // Ties broken by categoryId so the output is deterministic for a given input.
    .sort((a, b) => b.cents - a.cents || a.categoryId.localeCompare(b.categoryId));

  // The known discount is spread across the groups in proportion to what each
  // contributed to the basket (using net prices), because that is how a basket
  // coupon actually works — it is not a price cut on the largest department.
  // The share computed for unassigned lines is deliberately left out of the
  // groups; it stays part of the residual below.
  //
  // Only the KNOWN discount is spread. Whatever remains unexplained — a line the
  // OCR misread, a deposit it never listed — still lands on the largest group,
  // so a bad read stays concentrated and visible instead of being smeared
  // invisibly across every category.
  if (discountCents > 0 && netItemsCents > 0) {
    for (const group of ordered) {
      group.cents -= Math.round((group.cents / netItemsCents) * discountCents);
    }
    // The gate above guarantees discountCents < netItemsCents, so a group can only
    // reach zero through rounding, and only if it was worth a cent or two to
    // begin with. Publishing a zero-value category is nonsense; refusing is the
    // same answer this function gives everywhere else it cannot describe the
    // receipt honestly.
    if (ordered.some((group) => group.cents <= 0)) return [];
  }

  // The residual is whatever the assigned lines did not account for: unassigned
  // lines, an unexplained gap, or rounding. It goes to the largest group.
  const assignedCents = ordered.reduce((sum, g) => sum + g.cents, 0);
  const residual = totalCents - assignedCents - (depositSplit?.cents ?? 0);
  ordered[0].cents += residual;

  // A residual big enough to zero out the largest group means the arithmetic no
  // longer describes the receipt. Refusing beats publishing a nonsense split.
  if (ordered[0].cents <= 0) return [];

  // Appended only now: the deposit takes no share of the discount and absorbs
  // no residual. It is a printed, exact figure, and the two adjustments above
  // exist for figures that are neither.
  const all = depositSplit
    ? [...ordered, { ...depositSplit, itemIndexes: [] as number[] }]
    : ordered;

  // Re-sort: absorbing the residual can change which group is largest.
  all.sort((a, b) => b.cents - a.cents || a.categoryId.localeCompare(b.categoryId));

  const splits = all.map((group) => ({
    categoryId: group.categoryId,
    categoryName: group.categoryName,
    amount: fromCents(group.cents),
    percentage: Math.round((group.cents / totalCents) * 10000) / 100,
    itemIndexes: group.itemIndexes,
  }));

  // Percentages are rounded to 2dp individually, so make the largest absorb the
  // rounding drift and keep the set summing to exactly 100.
  const percentageDrift = 100 - splits.reduce((sum, s) => sum + s.percentage, 0);
  splits[0].percentage = Math.round((splits[0].percentage + percentageDrift) * 100) / 100;

  return splits;
}

export interface ExistingSplitShare {
  categoryId: string;
  amount: number;
}

export interface RescaledSplit {
  categoryId: string;
  amount: number;
  percentage: number;
}

/**
 * Redistributes an existing split across a new total, keeping each category's
 * proportion and the exact-sum invariant.
 *
 * This is what a split whose categories were NOT derived from line items needs
 * when the expense amount changes — a hand-made split has no item categories to
 * rebuild from, so proportional redistribution is the only honest answer, and
 * deleting it instead would silently discard the user's own work.
 *
 * Deliberately NOT expressible through buildCategorySplits: that function
 * reconciles lines against a total and refuses when they disagree by more than
 * the tolerance, which is exactly what an amount edit makes them do.
 */
export function rescaleSplits(splits: ExistingSplitShare[], total: number): RescaledSplit[] {
  if (!Number.isFinite(total) || total <= 0) return [];
  if (splits.length === 0) return [];

  const totalCents = toCents(total);
  const shares = splits
    .map((split) => ({ categoryId: split.categoryId, cents: toCents(split.amount) }))
    .filter((share) => Number.isFinite(share.cents));

  const previousCents = shares.reduce((sum, share) => sum + share.cents, 0);
  // Nothing to scale by: every share is zero, so no ratio exists.
  if (previousCents <= 0) return [];

  // Largest first, ties broken by categoryId, so the output is deterministic
  // for a given input — same convention as buildCategorySplits.
  const ordered = shares.sort((a, b) => b.cents - a.cents || a.categoryId.localeCompare(b.categoryId));

  const scaled = ordered.map((share, index) => ({
    categoryId: share.categoryId,
    cents: index === 0 ? 0 : Math.round((share.cents * totalCents) / previousCents),
  }));
  const allButLargest = scaled.slice(1).reduce((sum, share) => sum + share.cents, 0);
  scaled[0].cents = totalCents - allButLargest;

  // A residual big enough to zero out the largest share means the rescale no
  // longer describes a split. Refusing beats publishing a nonsense one.
  if (scaled[0].cents <= 0) return [];

  const result = scaled.map((share) => ({
    categoryId: share.categoryId,
    amount: fromCents(share.cents),
    percentage: Math.round((share.cents / totalCents) * 10000) / 100,
  }));

  const percentageDrift = 100 - result.reduce((sum, share) => sum + share.percentage, 0);
  result[0].percentage = Math.round((result[0].percentage + percentageDrift) * 100) / 100;

  return result;
}
