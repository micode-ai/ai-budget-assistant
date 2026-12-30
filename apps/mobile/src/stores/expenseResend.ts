/**
 * What the retry of a create must send beside the row's own columns, for a row the server has never
 * acknowledged (no `serverId`). An acknowledged row is an edit retry: its lines, split and receipt
 * are managed by their own requests and are never resent here.
 */
import { Platform } from 'react-native';
import type { Expense, ExpenseItem } from '@budget/shared-types';
import { getReceiptImageFromDb } from '@/db/expenseRepository';
import { loadItemsByExpenseId } from '@/db/expenseItemRepository';
import { readReceiptPartsStrict } from '@/db/receiptPartsRepository';
import { getSplitsForExpense } from '@/db/splitRepository';
import { getSharesForExpense } from '@/db/tripExpenseShareRepository';
import { getTagsForExpense } from '@/db/tagRepository';
import { getProjectIdForExpense } from '@/db/projectRepository';
import { buildReceiptImageFields } from '@/features/receipt/receiptParts';
import { lineDiscountOf } from '@/features/expenses/itemDiscount';
import { isPrivateName } from '@/features/categories/categoryPushRef';
import { useCategoryStore } from './categoryStore';
import { unsentCreateOf, type UnsentCreate, type UnsentSplit } from './unsentCreates';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * A line's or a split's category, by name: their DTOs carry no name fallback, and a category made
 * offline has no server row to be found by id. A private name never leaves the device.
 */
export function childCategoryRef(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  const category = useCategoryStore.getState().getCategoryById?.(id);
  return (!isPrivateName(category) && category?.name) || id;
}

/**
 * The receipt whose first push failed. Parts 2..N of a long receipt travel in the SAME create — the
 * API reads an image without parts as a one-image receipt and deletes stored parts. Any failed read
 * (the image OR the parts) sends no image at all: part 1 without its parts would delete the parts on
 * the server if the first push did land. The row itself still syncs.
 */
async function receiptOf(expense: Expense, kept: UnsentCreate) {
  if (Platform.OS === 'web') return kept.receipt ?? {};
  try {
    const image = await getReceiptImageFromDb(expense.id);
    if (!image || !(image.mimeType.startsWith('image/') || image.mimeType === 'application/pdf')) return {};
    const parts = await readReceiptPartsStrict(expense.id);
    return buildReceiptImageFields(image.base64, parts, image.mimeType);
  } catch (e) {
    console.warn('[expenseSync] receipt not attached to the retry:', message(e));
    return {};
  }
}

/** The server writes the lines only when the row has none, so a retry cannot double them (ABA-749). */
async function itemsOf(expense: Expense, inStore: ExpenseItem[] | undefined) {
  try {
    const stored = Platform.OS === 'web' ? inStore ?? [] : await loadItemsByExpenseId(expense.id);
    const items = stored.filter((i) => !i.isDeleted);
    if (items.length === 0) return undefined;
    return items.map((item) => ({
      description: item.description,
      canonicalName: item.canonicalName,
      quantity: Math.max(0, item.quantity ?? 1),
      unitPrice: Math.max(0, item.unitPrice ?? 0),
      totalPrice: Math.max(0, item.totalPrice ?? 0),
      ...(lineDiscountOf(item) != null ? { lineDiscount: lineDiscountOf(item)! } : {}),
      sortOrder: item.sortOrder,
      categoryId: childCategoryRef(item.categoryId),
    }));
  } catch (e) {
    console.warn('[expenseSync] receipt lines not attached to the retry:', message(e));
    return undefined;
  }
}

/** The amount may have been edited since the split was made: its parts follow, the last takes the rest. */
export function rescaleSplits(splits: UnsentSplit[], amount: number): UnsentSplit[] {
  const total = splits.reduce((sum, s) => sum + s.amount, 0);
  if (total <= 0 || Math.abs(total - amount) < 0.005) return splits;
  let left = Math.round(amount * 100);
  return splits.map((s, i) => {
    const cents = i === splits.length - 1 ? left : Math.round((s.amount / total) * amount * 100);
    left -= cents;
    return { ...s, amount: cents / 100 };
  });
}

/** The server writes the split only when the row has none, as it does the lines. */
async function splitsOf(expense: Expense, kept: UnsentCreate) {
  try {
    const splits: UnsentSplit[] | undefined =
      Platform.OS === 'web' ? kept.splits : await getSplitsForExpense(expense.id);
    if (!splits || splits.length === 0) return undefined;
    return rescaleSplits(splits, expense.amount).map((s) => ({
      categoryId: childCategoryRef(s.categoryId) ?? s.categoryId,
      amount: s.amount,
      percentage: s.percentage,
      notes: s.notes,
    }));
  } catch (e) {
    console.warn('[expenseSync] category split not attached to the retry:', message(e));
    return undefined;
  }
}

/** The server refuses these outright, and one refused create would hold the whole row back. */
function sharesFit(splitType: string, values: number[], amount: number): boolean {
  const sum = values.reduce((a, b) => a + b, 0);
  if (splitType === 'exact') return Math.abs(sum - amount) <= 0.01;
  return splitType !== 'shares' || sum > 0;
}

async function sharesOf(expense: Expense, kept: UnsentCreate, sentAmount: number) {
  try {
    const stored =
      Platform.OS === 'web' ? undefined : await getSharesForExpense(expense.id);
    const shares = stored ? stored.map((s) => ({ userId: s.userId, value: s.shareAmount })) : kept.shares;
    if (!shares || shares.length === 0) return {};
    const splitType = stored ? stored[0].shareType : kept.splitType ?? 'equal';
    if (!sharesFit(splitType, shares.map((s) => s.value), sentAmount)) {
      console.warn('[expenseSync] trip shares no longer match the amount, sent without them');
      return {};
    }
    return { splitType, shares };
  } catch (e) {
    console.warn('[expenseSync] trip shares not attached to the retry:', message(e));
    return {};
  }
}

/** Tags and the project: sent on every retry, since the server only ever adds them. */
export async function resentLinks(expense: Expense): Promise<{ tagIds?: string[]; projectId?: string }> {
  const tags = await getTagsForExpense(expense.id);
  const projectId = (await getProjectIdForExpense(expense.id)) || expense.projectId || undefined;
  // On web the row itself holds the tags, edits included.
  const tagIds =
    tags.length > 0
      ? tags.map((t) => t.id)
      : (Platform.OS === 'web' ? expense.tagIds : undefined) ?? unsentCreateOf(expense.id).tagIds;
  return { tagIds: tagIds?.length ? tagIds : undefined, projectId };
}

/** @param sentAmount the amount as it goes out: an encrypted account sends 0, which shares must match. */
export async function unackedCreateFields(expense: Expense, inStore: ExpenseItem[] | undefined, sentAmount: number) {
  if (expense.serverId) return {};
  const kept = unsentCreateOf(expense.id);
  const [receipt, items, splits, shares] = await Promise.all([
    receiptOf(expense, kept),
    itemsOf(expense, inStore),
    splitsOf(expense, kept),
    sharesOf(expense, kept, sentAmount),
  ]);
  return {
    ...receipt,
    ...(items ? { items } : {}),
    ...(splits ? { splits } : {}),
    ...shares,
    externalRef: expense.externalRef,
    receiptFingerprint: kept.receiptFingerprint,
    scanAttestation: kept.scanAttestation,
    mergeWithExpenseId: kept.mergeWithExpenseId,
  };
}
