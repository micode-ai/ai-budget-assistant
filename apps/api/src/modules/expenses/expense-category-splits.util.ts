import type { PrismaClient } from '@prisma/client';
import { buildCategorySplits, rescaleSplits } from '../../common/utils/receipt-category-split';

/**
 * Re-derives an expense's category splits from its persisted line-item
 * categories, and removes them when they can no longer be derived.
 *
 * The auto-split rests on one invariant: Σ split amounts === expense amount,
 * exactly, to the cent. `analytics.service.ts` computes the period total from
 * `expense.amount` (line 194) but groups by splits (line 218), so a set that
 * does not add up makes the breakdown disagree with the total and corrupts
 * every percentage the user sees. Creation enforces the invariant; this is
 * what defends it afterwards, on the two paths that can break it — an amount
 * edit and an item edit.
 *
 * Re-derivation is exactly why `expense_items.category_id` is persisted (see
 * the design spec's Storage section) — no LLM call is involved. It degrades to
 * removal on its own: when the items no longer reconcile with the amount,
 * `buildCategorySplits`'s tolerance gate returns `[]` and the split disappears.
 * Refusing to show a split beats showing a wrong one — the same philosophy as
 * the tolerance gate itself.
 *
 * All arithmetic comes from `buildCategorySplits`; nothing here computes,
 * rounds or redistributes an amount.
 *
 * Account scoping lives in the caller: `expensePk` is always the output of
 * `findOne`/`resolveExpenseRow`, both of which filter on `accountId`.
 * `expense_items` and `expense_category_splits` carry no accountId of their
 * own and are scoped through that resolved expense PK, exactly like every
 * other item query.
 *
 * @param client the Prisma client, or an open transaction client when the
 *   caller already has one (`update()` re-derives inside its transaction so a
 *   failure rolls the amount edit back with it).
 */
export async function rebuildCategorySplits(
  client: Pick<PrismaClient, 'expenseCategorySplit' | 'expenseItem' | 'expense'>,
  expensePk: string,
  total: number,
): Promise<void> {
  const existing = await client.expenseCategorySplit.findMany({
    where: { expenseId: expensePk, isDeleted: false },
    select: { id: true, categoryId: true, amount: true },
  });
  // An expense that was never split has no invariant to defend — and must not
  // acquire one as a side effect of an unrelated edit.
  if (existing.length === 0) return;

  // Read here rather than take it from a caller: `total` is post-discount
  // while the stored line items are priced pre-discount, so re-deriving
  // without it would fail the tolerance gate and delete the split of every
  // receipt that carried a basket coupon — on an edit that had nothing to do
  // with its categories.
  const expense = await client.expense.findUnique({
    where: { id: expensePk },
    select: { discountAmount: true },
  });

  const items = await client.expenseItem.findMany({
    where: { expenseId: expensePk, isDeleted: false },
    orderBy: { sortOrder: 'asc' },
    select: {
      totalPrice: true,
      lineDiscount: true,
      categoryId: true,
      category: { select: { name: true } },
    },
  });

  // Two kinds of split live in this table and they need opposite treatment.
  //
  // A split DERIVED from a receipt's line items is rebuilt from those items:
  // they are the ground truth for which money sits in which category, and if
  // they no longer reconcile with the new total, buildCategorySplits refuses
  // and the split is removed — better none than a wrong one.
  //
  // A split the user made BY HAND has no item categories behind it (a manual
  // split is created on an expense with no line items at all). There is
  // nothing to derive from, so rebuilding would delete the user's own work on
  // any amount edit. It is redistributed proportionally instead.
  const derivedFromItems = items.some((item) => !!item.categoryId);

  const splits = derivedFromItems
    ? buildCategorySplits({
        items: items.map((item, index) => ({
          index,
          amount: Number(item.totalPrice),
          lineDiscount: item.lineDiscount ? Number(item.lineDiscount) : undefined,
          categoryId: item.categoryId,
          categoryName: item.category?.name ?? null,
        })),
        total,
        discount: expense?.discountAmount != null ? Number(expense.discountAmount) : null,
      })
    : rescaleSplits(
        existing.map((split) => ({ categoryId: split.categoryId, amount: Number(split.amount) })),
        total,
      );

  await client.expenseCategorySplit.updateMany({
    where: { expenseId: expensePk, isDeleted: false },
    data: { isDeleted: true },
  });

  if (splits.length > 0) {
    await client.expenseCategorySplit.createMany({
      data: splits.map((split) => ({
        expenseId: expensePk,
        categoryId: split.categoryId,
        amount: split.amount,
        percentage: split.percentage,
      })),
    });
  }
}
