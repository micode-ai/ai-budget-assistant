/**
 * What a create carried beside the row itself, kept in memory until the server acknowledges it.
 *
 * Native reads most of it back from SQLite, so only what no table holds is kept there. Web has no
 * SQLite: the store keeps the row, and tags, receipt, split and shares would be lost with the
 * failed request.
 */
import type { CreateExpenseDto, ShareType } from '@budget/shared-types';
import type { buildReceiptImageFields } from '@/features/receipt/receiptParts';

export type UnsentSplit = { categoryId: string; amount: number; percentage: number; notes?: string };

export interface UnsentCreate {
  tagIds?: string[];
  projectId?: string;
  splits?: UnsentSplit[];
  shares?: CreateExpenseDto['shares'];
  splitType?: ShareType;
  receipt?: ReturnType<typeof buildReceiptImageFields>;
  receiptFingerprint?: string;
  scanAttestation?: string;
  mergeWithExpenseId?: string;
}

const kept = new Map<string, UnsentCreate>();

export const keepUnsentCreate = (id: string, extras: UnsentCreate): void => void kept.set(id, extras);
export const unsentCreateOf = (id: string): UnsentCreate => kept.get(id) ?? {};
export const forgetUnsentCreate = (id: string): void => void kept.delete(id);
/** Another user or account: what the previous one could not send must not stay behind. */
export const clearUnsentCreates = (): void => kept.clear();
