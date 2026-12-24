/**
 * The receipt photo and the parts 2..N of a long receipt.
 */
import {
  saveReceiptImageLocally,
  getReceiptImageFromDb,
  deleteReceiptImageLocally,
} from '@/db/expenseRepository';
import { saveReceiptPartsLocally, deleteReceiptPartsLocally, getReceiptPartsFromDb } from '@/db/receiptPartsRepository';
import { mergeReceiptParts, localExtraParts, extraPartsOf, type IndexedReceiptPart } from '@/features/receipt/receiptPartsView';
import { api } from '@/services/api';
import type { ExpenseState } from './expenseStore.types';


/** Expenses known to be single-photo receipts this session (skips the parts read). */
const noReceiptParts = new Set<string>();

/** For the store's `reset()`. */
export function resetReceiptPartsMemo(): void {
  noReceiptParts.clear();
}

type Actions = Pick<
  ExpenseState,
  | 'loadReceiptImage'
  | 'loadReceiptParts'
  | 'saveReceiptImage'
  | 'deleteReceiptImage'
>;

export function createExpenseReceiptActions(): Actions {
  return {
    loadReceiptImage: async (expenseId: string): Promise<{ base64: string; mimeType: string } | null> => {
      try {
        const local = await getReceiptImageFromDb(expenseId);
        if (local) return local;

        try {
          const result = await api.getReceiptImage(expenseId);
          if (result?.imageBase64) {
            const mimeType = result.mimeType || 'image/jpeg';
            await saveReceiptImageLocally(expenseId, result.imageBase64, mimeType);
            return { base64: result.imageBase64, mimeType };
          }
        } catch { /* offline */ }

        return null;
      } catch (e) {
        console.error('Failed to load receipt image:', e);
        return null;
      }
    },

    loadReceiptParts: async (expenseId: string): Promise<IndexedReceiptPart[]> => {
      const local = localExtraParts(await getReceiptPartsFromDb(expenseId));
      if (local.length > 0) return local;
      if (noReceiptParts.has(expenseId)) return [];
      // Parts-only read (`from=2`): a single-photo receipt costs no bytes. A
      // failure THROWS on every platform — reading it as "no parts" would let
      // Extract items replace the line items from part 1 alone.
      const all = await api.getReceiptParts(expenseId, { from: 2 });
      const parts = mergeReceiptParts(
        local,
        extraPartsOf(all.map((p) => ({ index: p.index, imageBase64: p.imageBase64, mimeType: p.mimeType }))),
      );
      if (parts.length === 0) {
        noReceiptParts.add(expenseId);
      } else {
        await saveReceiptPartsLocally(
          expenseId,
          parts.map((p) => ({ imageBase64: p.imageBase64, mimeType: p.mimeType })),
        ).catch((e) => console.warn('[expenseStore] receipt parts not cached locally:', e));
      }
      return parts;
    },

    saveReceiptImage: async (expenseId: string, imageBase64: string, mimeType?: string) => {
      try {
        await saveReceiptImageLocally(expenseId, imageBase64, mimeType);
        // Replacing part 1 deletes the other parts on the server; mirror it.
        await deleteReceiptPartsLocally(expenseId).catch((e) =>
          console.warn('[expenseStore] local receipt parts not cleared:', e),
        );
        api.saveReceiptImage(expenseId, imageBase64, mimeType).catch((e) =>
          console.warn('Receipt image sync deferred (offline?):', e),
        );
      } catch (e) {
        console.error('Failed to save receipt image:', e);
      }
    },

    deleteReceiptImage: async (expenseId: string) => {
      try {
        await deleteReceiptImageLocally(expenseId);
        await deleteReceiptPartsLocally(expenseId).catch((e) =>
          console.warn('[expenseStore] local receipt parts not cleared:', e),
        );
        await api.deleteReceiptImage(expenseId);
      } catch (e) {
        console.error('Failed to delete receipt image:', e);
      }
    },
  };
}
