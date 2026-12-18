import type { Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { ReceiptImagePart } from '@budget/shared-types';
import type { ExpensesService } from '../modules/expenses/expenses.service';
import type { CategoriesService } from '../modules/categories/categories.service';
import type { ShoppingListService } from '../modules/shopping-list/shopping-list.service';
import type { ChatActionRecorderService } from '../modules/ai/services/chat-action-recorder.service';
import { buildItemCategoryMap, resolveProposedSplits } from '../modules/ai/utils/receipt-split-items';
import { logFireAndForget } from './utils/fire-and-forget';

/**
 * Saving a confirmed scanned receipt from a bot — the platform-neutral half of
 * the Telegram / WhatsApp / Slack `saveReceipt`, which used to carry three
 * copies that drifted (Slack alone saved the original upload as the image).
 * Each handler keeps the platform half: reading the pending receipt, the
 * merge question, clearing its own cache keys, rendering the confirmation.
 */

/** The fields of a pending receipt the expense is built from. */
export interface SavableReceipt {
  userId: string;
  accountId: string;
  amount: number;
  currencyCode: string;
  description: string;
  categoryId: string | null;
  date: string | null;
  discountAmount: number | null;
  depositAmount: number | null;
  paymentMethod?: 'cash' | 'card' | 'transfer' | 'other' | null;
  paymentCard?: string | null;
  merchant?: string | null;
  location?: { lat: number; lng: number; name?: string } | null;
  categorySplits?: Parameters<typeof resolveProposedSplits>[0];
  items: Array<{
    description: string;
    categoryId?: string | null;
    canonicalName?: string;
    quantity?: number;
    unitPrice?: number;
    totalPrice: number;
    lineDiscount?: number;
  }>;
  parts?: ReceiptImagePart[];
  /** Legacy (written before `parts` existed); read only as part 1's fallback. */
  receiptImageBase64?: string;
  receiptMimeType: string;
  /** The original upload, when part 1 is its thumbnail (Slack): saved as the image of a single-photo receipt. */
  originalImage?: ReceiptImagePart;
  receiptFingerprint?: string;
  scanAttestation?: string;
  mergeCandidate?: { id: string; what: string } | null;
}

export interface ReceiptSaveDeps {
  categoriesService: Pick<CategoriesService, 'create'>;
  expensesService: Pick<ExpensesService, 'create'>;
}

/** Creates the expense for a confirmed receipt (new proposed categories included). */
export async function createReceiptExpense(
  deps: ReceiptSaveDeps,
  data: SavableReceipt,
  mode?: 'merge' | 'keep',
) {
  const resolvedSplits = await resolveProposedSplits(data.categorySplits ?? [], (name) =>
    deps.categoriesService.create(data.accountId, data.userId, { name, type: 'expense', icon: '🏷️' }),
  );
  const itemCategoryIds = buildItemCategoryMap(resolvedSplits);
  const parts: ReceiptImagePart[] =
    data.parts ?? (data.receiptImageBase64 ? [{ imageBase64: data.receiptImageBase64, mimeType: data.receiptMimeType }] : []);
  // A single photo saves the original upload, exactly as before; a multi-part
  // receipt saves the parts it read (part 1 may then be the thumbnail).
  const image = parts.length <= 1 && data.originalImage ? data.originalImage : parts[0];

  return deps.expensesService.create(data.accountId, data.userId, {
    localId: randomUUID(),
    amount: data.amount,
    discountAmount: data.discountAmount || undefined,
    depositAmount: data.depositAmount || undefined,
    paymentMethod: data.paymentMethod ?? undefined,
    paymentCard: data.paymentCard ?? undefined,
    currencyCode: data.currencyCode,
    description: data.description,
    merchant: data.merchant ?? undefined,
    categoryId: data.categoryId || undefined,
    date: data.date ? `${data.date}T12:00:00.000Z` : new Date().toISOString(),
    source: 'ocr',
    location: data.location ?? undefined,
    splits: resolvedSplits.length ? resolvedSplits : undefined,
    // Part 1 is the receipt image every reader shows; parts 2..N travel beside it.
    receiptImageBase64: image?.imageBase64,
    receiptImageParts: parts.length > 1 ? parts.slice(1) : undefined,
    receiptMimeType: image?.mimeType ?? data.receiptMimeType,
    receiptFingerprint: data.receiptFingerprint,
    scanAttestation: data.scanAttestation,
    // The user chose to fold the matching expense into this receipt (ABA-744).
    mergeWithExpenseId: mode === 'merge' ? data.mergeCandidate?.id : undefined,
    items: data.items.map((item, index) => ({
      description: item.description,
      canonicalName: item.canonicalName,
      quantity: item.quantity || 1,
      unitPrice: item.unitPrice || item.totalPrice,
      totalPrice: item.totalPrice,
      // The scan's own line discount (ABA-986), clamped to the line.
      ...(item.lineDiscount && item.lineDiscount > 0
        ? { lineDiscount: Math.min(item.lineDiscount, item.totalPrice) }
        : {}),
      sortOrder: index,
      categoryId: itemCategoryIds.get(index) ?? item.categoryId ?? undefined,
    })),
  });
}

/**
 * Auto-check-off of matching shopping-list items. Its failure must never be
 * reported as an expense-creation failure — the expense already exists.
 */
export async function reconcileReceiptShoppingList(
  shoppingList: Pick<ShoppingListService, 'reconcileWithReceipt'>,
  logger: Logger,
  accountId: string,
  items: SavableReceipt['items'],
): Promise<string[]> {
  const reconciled = await shoppingList.reconcileWithReceipt(accountId, items).catch((e) => {
    logger.warn(`shoppingListService.reconcileWithReceipt failed: ${e}`);
    return { checkedLabels: [] as string[] };
  });
  return reconciled.checkedLabels;
}

/**
 * Makes the write undoable via chat's "undo" (ABA-599) — a receipt-confirm
 * button never touches ChatActionLifecycleService.confirmAction. Fire-and-forget:
 * never affects the reply already sent. `relink` stores a new conversation id on
 * the platform's link (Telegram user id, phone number, Slack user id).
 */
export function recordReceiptUndoable(
  recorder: Pick<ChatActionRecorderService, 'recordExternalWrite'>,
  logger: Logger,
  data: Pick<SavableReceipt, 'userId' | 'accountId'>,
  expense: { id: string; amount: unknown; currencyCode: string; description: string; date: string | Date | null },
  currentConversationId: string | null | undefined,
  relink: (newConversationId: string) => Promise<unknown>,
): void {
  const current = currentConversationId ?? null;
  void recorder
    .recordExternalWrite({
      userId: data.userId,
      accountId: data.accountId,
      conversationId: current,
      actionType: 'create_expense',
      resultData: {
        id: expense.id,
        amount: Number(expense.amount),
        currencyCode: expense.currencyCode,
        description: expense.description,
        category: (expense as any)?.category?.name,
        date: expense.date,
      },
    })
    .then((newConversationId) => {
      if (newConversationId !== current) return relink(newConversationId);
    })
    .catch(logFireAndForget(logger, 'PhotoHandler.recordUndoable'));
}
