/**
 * State and action signatures of `useExpenseStore`, shared by the store and its action modules.
 */
import type { StoreApi } from 'zustand';
import type { Expense, ExpenseItem, MergeExpensesFieldChoices, ExpenseShareDto, ShareType, ReceiptImagePart } from '@budget/shared-types';
import type { StatementRange } from '@/features/import/statementCheck';
import type { PaymentFilterValue } from '@/features/expenses/paymentFilter';
import type { IndexedReceiptPart } from '@/features/receipt/receiptPartsView';

export interface ExpenseFilters {
  dateRange: 'week' | 'month' | 'year' | 'all' | 'custom';
  categoryId: string | null;
  merchants: string[];
  searchQuery: string;
  /** Show only expenses not yet ticked as matched with the bank (ABA-944). */
  uncheckedOnly?: boolean;
  /** Show only rows that belong to a recurring series (ABA-946). */
  recurringOnly?: boolean;
  /**
   * Dates of an imported statement. Overrides the period and hides cash and planned rows, which a
   * bank cannot confirm. Choosing any period clears it.
   */
  statementRange?: StatementRange;
  /** "Paid by" filter: a method, "not recorded" or one card. Hides planned rows. */
  payment?: PaymentFilterValue | null;
  /**
   * An exact day window (local `YYYY-MM-DD`, inclusive) carried over from Analytics, whose month
   * can be a financial month. Overrides the period; choosing any period clears it.
   */
  dayRange?: { from: string; to: string };
  customMonth?: number; // 0-11
  customYear?: number;
}

export interface CategoryBreakdown {
  categoryId: string | null;
  name: string;
  amount: number;
  percentage: number;
  count: number;
  color?: string;
}

export interface ExpenseState {
  expenses: Expense[];
  isLoading: boolean;
  error: string | null;
  /**
   * When the server pull last *succeeded*, or `null` if it has not yet this
   * session. Additive and read by nothing on mobile: it exists because on web
   * SQLite is a mock and `_doPullAndMerge` swallows a failed pull with a
   * `console.warn`, setting no flag — so `expenses.length === 0` cannot tell
   * an empty account apart from a request that never came back. See
   * `resolveWebFirstRun`.
   */
  lastPullAt: number | null;
  /** The account `lastPullAt` belongs to — see the twin field on `incomeStore`. */
  lastPullAccountId: string | null;
  filters: ExpenseFilters;
  expenseItems: Record<string, ExpenseItem[]>;

  // Computed values
  totalThisMonth: number;
  expenseTotalsByCurrency: Record<string, number>;

  // Actions
  loadExpenses: (opts?: { force?: boolean }) => Promise<void>;
  setExpenses: (expenses: Expense[]) => void;
  addExpense: (expense: Omit<Expense, 'id' | 'localId' | 'accountId' | 'createdAt' | 'updatedAt' | 'syncStatus' | 'syncVersion' | 'isDeleted' | 'items' | 'splits'> & { items?: { description: string; canonicalName?: string; quantity?: number; unitPrice?: number; totalPrice: number; lineDiscount?: number | null; sortOrder?: number; categoryId?: string }[]; receiptImageBase64?: string; receiptImageParts?: ReceiptImagePart[]; receiptMimeType?: string; receiptFingerprint?: string; scanAttestation?: string; mergeWithExpenseId?: string; splits?: { categoryId: string; amount: number; percentage: number; notes?: string }[]; splitType?: ShareType; shares?: ExpenseShareDto[] }) => Promise<Expense>;
  /**
   * Local first, then the push. The returned promise settles when the push does — `true` when the
   * server accepted it, `false` offline / on failure (it never rejects). Callers may ignore it.
   */
  updateExpense: (id: string, updates: Partial<Expense> & { splitType?: ShareType; shares?: ExpenseShareDto[] }) => Promise<boolean>;
  setExpenseProject: (expenseId: string, projectId: string | null) => Promise<void>;
  deleteExpense: (id: string) => void;
  /** Drops the local copy of an expense the SERVER already deleted; nothing is pushed. */
  dropServerDeletedExpense: (serverId: string) => Promise<void>;
  bulkUpdateExpenses: (ids: string[], patch: { categoryId?: string | null; tagIds?: string[]; isDeleted?: boolean }, options?: { awaitServer?: boolean }) => Promise<void>;
  /** Puts the rows in a project, or out of any (`null`). Rejects when the server does. */
  assignExpensesToProject: (ids: string[], projectId: string | null) => Promise<void>;
  mergeExpenses: (keepId: string, mergeId: string, fieldChoices?: MergeExpensesFieldChoices) => Promise<void>;
  moveExpense: (id: string, targetAccountId: string) => Promise<void>;
  /** Online-only, like stopRecurringExpense; `null` removes the end. */
  setRecurringEnd: (id: string, endsOn: string | null) => Promise<void>;
  stopRecurringExpense: (id: string) => Promise<void>;
  setFilters: (filters: Partial<ExpenseFilters>) => void;
  /** Ticks every listed expense as checked (offline-first: SQLite, then one server call). */
  markCleared: (ids: string[]) => Promise<boolean>;

  // Expense Items actions
  loadExpenseItems: (expenseId: string) => Promise<ExpenseItem[]>;
  /**
   * `adjustAmount` (ABA-886): a HAND edit of a line moves the expense total by the
   * line's delta, sent with the line so the server writes both in one transaction.
   * Off for "Extract items", which re-reads the same receipt and must not move it.
   */
  addExpenseItem: (expenseId: string, itemData: { description: string; quantity: number; unitPrice: number; totalPrice: number; lineDiscount?: number | null; sortOrder: number }, opts?: { adjustAmount?: boolean }) => ExpenseItem;
  updateExpenseItem: (expenseId: string, itemId: string, updates: Partial<ExpenseItem>, opts?: { adjustAmount?: boolean }) => void;
  deleteExpenseItem: (expenseId: string, itemId: string, opts?: { adjustAmount?: boolean }) => void;

  // Receipt Image actions
  loadReceiptImage: (expenseId: string) => Promise<{ base64: string; mimeType: string } | null>;
  /** Parts 2..N of a long receipt (local first, then the server). Empty = a single-photo receipt. Throws on web when the server read fails (no local copy to fall back on). */
  loadReceiptParts: (expenseId: string) => Promise<IndexedReceiptPart[]>;
  saveReceiptImage: (expenseId: string, imageBase64: string, mimeType?: string) => Promise<void>;
  deleteReceiptImage: (expenseId: string) => Promise<void>;

  // Sync
  syncPendingExpenses: () => Promise<void>;

  // Selectors
  getFilteredExpenses: (opts?: { ignoreUnchecked?: boolean; ignorePayment?: boolean }) => Expense[];
  getDistinctMerchants: () => string[];
  getMerchantCounts: () => { merchant: string; count: number }[];
  renameMerchant: (from: string, to: string | null) => Promise<number>;
  mergeMerchants: (sources: string[], target: string) => Promise<number>;
  getExpensesByCategory: () => CategoryBreakdown[];
  getTrendVsLastPeriod: () => number;

  reset: () => void;
}

export type ExpenseSet = StoreApi<ExpenseState>['setState'];
export type ExpenseGet = StoreApi<ExpenseState>['getState'];
