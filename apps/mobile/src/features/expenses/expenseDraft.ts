import type { Currency, PaymentMethod, RecurringPeriod, ShareType } from '@budget/shared-types';
import type { PendingCategorySplit } from '@/hooks/useCategorySplitEditor';
import type { ExpenseCreatePrefill } from '@/components/expenses/create/ExpenseCreateForm';
import type { PetCostValues } from '@/hooks/usePetCostDraft';
import type { VehicleCostValues } from '@/hooks/useVehicleCostDraft';
import type { UtilityReadingValues } from '@/hooks/useUtilityReadingDraft';
import type { SeriesEndMode } from './recurringEnd';
import type { ManualAttachment } from '@/features/receipt/manualAttachment';

/** A half-filled add-expense form. Device-only: never synced, never sent to the server. */
export interface ExpenseDraftValues {
  amount: string;
  tipText: string;
  payMethod: PaymentMethod | null;
  payCard: string;
  description: string;
  merchant: string;
  categoryId: string;
  tagIds: string[];
  projectId: string | null;
  currencyCode: Currency;
  /** Full ISO timestamp. */
  date: string;
  isPrivate: boolean;
  privateUntil: string | null;
  isRecurring: boolean;
  recurringPeriod: RecurringPeriod;
  /** The series end choice; absent in older drafts. */
  endsMode?: SeriesEndMode;
  /** Full ISO timestamp. */
  endsDate?: string;
  endsCount?: string;
  isDebt: boolean;
  debtContactName: string;
  debtDueDate: string | null;
  splits: PendingCategorySplit[];
  splitType: ShareType;
  shares: { userId: string; value: number }[];
  /** Trip members taken out of the split. */
  excludedMemberIds: string[];
  /** Where the expense was first being entered, not where it is resumed. */
  location: { lat: number; lng: number; name?: string } | null;
  /** The place was picked or taken off by hand; absent in older drafts. */
  placeTouched?: boolean;
  childIds: string[];
  /** Online-only links saved after the expense; absent in older drafts. */
  pet?: PetCostValues | null;
  car?: VehicleCostValues | null;
  reading?: UtilityReadingValues | null;
  /** A receipt file waiting to be saved with the expense; absent in older drafts. */
  attachment?: ManualAttachment | null;
}

export interface ExpenseDraft {
  savedAt: number;
  /** The hand-off the form was opened with: debt repayment link, series id, `externalRef`. */
  prefill: ExpenseCreatePrefill;
  values: ExpenseDraftValues;
}

export const EXPENSE_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function parseExpenseDraft(raw: string | undefined, now: number): ExpenseDraft | null {
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as ExpenseDraft;
    const v = draft?.values;
    if (!v || typeof v.amount !== 'string' || typeof v.description !== 'string') return null;
    if (!Array.isArray(v.tagIds) || !Array.isArray(v.splits) || !Array.isArray(v.childIds)) return null;
    if (typeof draft.savedAt !== 'number' || now - draft.savedAt >= EXPENSE_DRAFT_TTL_MS) return null;
    return draft;
  } catch {
    return null;
  }
}

/** Currency and date alone are defaults, not something worth resuming. */
export function hasDraftContent(v: ExpenseDraftValues): boolean {
  return Boolean(
    v.amount.trim() ||
      v.tipText.trim() ||
      v.description.trim() ||
      v.merchant.trim() ||
      v.categoryId ||
      v.projectId ||
      v.payMethod ||
      v.debtContactName.trim() ||
      v.tagIds.length ||
      v.splits.length ||
      v.childIds.length ||
      v.pet ||
      v.car ||
      v.reading ||
      v.attachment?.uris.length,
  );
}

/**
 * What counts as a change by the user. A GPS location arrives on its own, and the trip picker emits
 * equal shares on mount and on every amount change, so neither counts: an equal split is changed
 * only by taking a member out (`excludedMemberIds`).
 */
export function changesSignature(v: ExpenseDraftValues): string {
  return JSON.stringify({ ...v, location: v.placeTouched ? v.location : null, shares: v.splitType === 'equal' ? [] : v.shares });
}
