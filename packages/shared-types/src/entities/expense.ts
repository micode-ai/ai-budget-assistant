import type { Currency, SyncStatus, ExpenseSource, RecurringPeriod, PaymentMethod } from './primitives';
import type { Category } from './category';
import type { ExpenseTag } from './tag';
import type { ExpenseChildLink } from './child';

/** One extra photo (part 2..N) of a multi-photo receipt. */
export interface ReceiptImagePart {
  imageBase64: string;
  mimeType: string;
}

export interface ExpenseItem {
  id: string;
  localId: string;
  expenseId: string;
  description: string;
  /**
   * OCR-resolved canonical product name (e.g. "Mleko Łaciate 3,2% 1L"), used to
   * match the same product across receipts for price-history tracking. `undefined`
   * for manually-added items — never invent one on the client.
   */
  canonicalName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  sortOrder: number;
  /** Child costs: the child this line is attributed to (server PK), or null. */
  childId?: string | null;
  /** The line's own category (receipt category split), when the server sent it. */
  categoryId?: string | null;
  /** A discount printed against this line, when the server sent it. */
  lineDiscount?: number | null;
  createdAt: Date;
  updatedAt: Date;
  isDeleted: boolean;
  syncStatus: SyncStatus;
  syncVersion: number;
}

export interface ExpenseCategorySplit {
  id: string;
  expenseId: string;
  categoryId: string;
  category?: Category;
  amount: number;
  percentage: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  isDeleted: boolean;
  syncVersion: number;
}

export interface Expense {
  id: string;
  localId: string;
  serverId?: string;
  /** Server-side copy of the mobile device's local ID (clientId column in DB). Present on API responses. */
  clientId?: string | null;
  userId: string;
  accountId: string;
  amount: number;
  discountAmount?: number;
  /** Returnable-packaging deposit included in `amount` (kaucja / Pfand). */
  depositAmount?: number;
  /** Tip / service charge INCLUDED in `amount` (an "of which" figure). */
  tipAmount?: number;
  /** How it was paid; undefined = not recorded. Plaintext even on E2EE rows. */
  paymentMethod?: PaymentMethod | null;
  /** Free-text card label ("Visa 1234"), only with `paymentMethod: 'card'`. */
  paymentCard?: string | null;
  /** "Worth it?" rating: true = worth it, false = not worth it, undefined = unrated. Plaintext even on E2EE rows. */
  worthIt?: boolean | null;
  /** Ticked by the user after matching it with the bank. Plaintext even on E2EE rows. */
  isCleared?: boolean;
  /** Details visible to the author only; the amount still counts (shared accounts). */
  isPrivate?: boolean;
  /** `YYYY-MM-DD` on which a private expense opens itself. */
  privateUntil?: string | null;
  currencyCode: Currency;
  description?: string;
  notes?: string;
  merchant?: string;
  categoryId?: string;
  /** Populated category object returned by the API (in addition to categoryId). */
  category?: Category | null;
  date: Date;
  time?: string;
  /** `null` is an explicit clear signal on update (mirrors `UpdateExpenseDto.location`); reads never return `null`, only `undefined`. */
  location?: {
    lat: number;
    lng: number;
    name?: string;
  } | null;
  /** Separate lat column as returned by the API (server uses locationLat/locationLng, not a location object). */
  locationLat?: number | null;
  /** Separate lng column as returned by the API. */
  locationLng?: number | null;
  /** Separate name column as returned by the API. */
  locationName?: string | null;
  receiptUrl?: string;
  isRecurring: boolean;
  recurringId?: string;
  recurringPeriod?: RecurringPeriod;
  /** Last day a due date of the series may fall on (`YYYY-MM-DD`); null = never ends. */
  recurringEndsOn?: string | null;
  source: ExpenseSource;
  externalRef?: string;
  items?: ExpenseItem[];
  receiptImageBase64?: string;
  /** Parts 2..N of a multi-photo receipt, top to bottom (part 1 is receiptImageBase64). */
  receiptImageParts?: ReceiptImagePart[];
  tags?: ExpenseTag[];
  /** Prisma relation name used in API responses (alias for tags). */
  expenseTags?: ExpenseTag[];
  tagIds?: string[];
  /** Child costs: whole-expense attribution links returned by the API (server PKs). */
  expenseChildren?: ExpenseChildLink[];
  /**
   * Mobile-only in-memory hydration (web build): true when any live receipt line
   * of this expense is attributed to a child, read from the list pull's `items`.
   * The web keeps no line rows in memory, so this is what lets a bulk
   * "Assign to child" skip per-line expenses without one request per row.
   * Native never sets it — it reads the lines from SQLite instead.
   */
  hasLineChildren?: boolean;
  categorySplits?: ExpenseCategorySplit[];
  /**
   * Mobile-only in-memory hydration: this expense's category splits, bulk-loaded
   * from the local SQLite `expense_category_splits` table and attached during the
   * pull-and-merge cycle (`expenseSync.ts`'s `attachSplits`, via
   * `splitRepository.ts`'s `getSplitsForExpenses`). `useCategoryAnalytics` groups
   * by these when present instead of by `categoryId` (receipt-category-autosplit).
   * Distinct from `categorySplits` above (the raw API relation shape) so the
   * mobile hydration step never has to reconcile the two shapes.
   */
  splits?: ExpenseCategorySplit[];
  projectId?: string;
  /** Project join-table entries as returned by the API. */
  projectExpenses?: Array<{
    id: string;
    projectId?: string;
    project?: {
      id: string;
      accountId: string;
      clientId?: string | null;
      name: string;
      description?: string | null;
      color?: string | null;
      icon?: string | null;
      startDate?: string | null;
      endDate?: string | null;
      budget?: number | null;
      currencyCode?: string | null;
      isArchived?: boolean;
      createdAt?: string;
      updatedAt?: string;
      isDeleted?: boolean;
      syncVersion?: number;
    } | null;
    isDeleted?: boolean;
    syncVersion?: number;
    createdAt?: string;
    updatedAt?: string;
  }>;
  isDebt: boolean;
  isDebtRepayment: boolean;
  debtContactName?: string;
  debtDueDate?: Date;
  relatedDebtIncomeId?: string;
  createdByUserName?: string | null;
  /**
   * The third-party app that created this expense through the public API
   * (`id` is its public client id, `aba_ci_…`), or null. Server-set only —
   * never part of any create/update/sync payload.
   */
  createdByApp?: { id: string; name: string } | null;
  isPlanned?: boolean;
  /**
   * True for a debt receivable row created by a receipt split — excluded from
   * spending totals since the money already left the account as the original
   * receipt. The database column is `NOT NULL DEFAULT false`; it is optional
   * here only because mobile builds partial Expense literals, exactly as
   * `isPlanned` above does.
   *
   * Treat absent as false: filter with `!e.isSplitReceivable`, never with
   * `e.isSplitReceivable === false`, which would wrongly drop every row that
   * simply omitted the field.
   */
  isSplitReceivable?: boolean;
  /**
   * The tracked subscription whose renewal booked this expense (ABA-776). Set only by the
   * server's renewal cron; absent/null on every other row. Lets the app count the charge as a
   * fixed cost without matching it by name and amount.
   */
  userSubscriptionId?: string | null;
  /**
   * Budget mirror (ABA-660): set on a `source: 'group'` share row, the group expense it mirrors.
   * Amount, date and currency of such a row follow the group and are read-only; the category is the
   * user's. Absent on every other row.
   */
  groupExpenseId?: string | null;
  paidByUserId?: string | null;
  /** E2EE encrypted payload field (present on API responses when encryption is enabled). */
  encryptedPayload?: string | null;
  /** E2EE key version field. */
  encryptionKeyVersion?: string | null;
  createdAt: Date;
  updatedAt: Date;
  isDeleted: boolean;
  syncStatus: SyncStatus;
  syncVersion: number;
}

export interface WorthItBucket {
  key: string;
  label: string;
  currencyCode: string;
  ratedSpend: number;
  notWorthSpend: number;
  /** notWorthSpend / ratedSpend, 0..1. */
  regretShare: number;
  ratedCount: number;
}

export interface WorthItSummary {
  byCategory: WorthItBucket[];
  byMerchant: WorthItBucket[];
}

export interface WorthItCheckInItem {
  id: string;
  clientId: string | null;
  amount: number;
  currencyCode: string;
  merchant: string | null;
  description: string | null;
  date: string;
  categoryId: string | null;
}

/** An invoice PDF / warranty photo attached to an expense (metadata only; bytes are fetched on demand). */
export interface ExpenseDocumentMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}
