import type { BillChecklistItem } from './insights';

export type CloseOutStepKey = 'uncategorized' | 'duplicates' | 'recurring_missing';

export interface CloseOutStep {
  key: CloseOutStepKey;
  /** Items still needing attention; 0 means the step is done. */
  count: number;
}

export interface CloseOutDuplicateRow {
  /** Server expense id. */
  expenseId: string;
  authorName: string;
  /** ISO instant the record was added: what tells two identical records apart. */
  createdAt: string;
}

/** Records with the same date, amount, currency, merchant and description. */
export interface CloseOutDuplicateGroup {
  key: string;
  label: string;
  /** YYYY-MM-DD. */
  date: string;
  /** In the records' own currency. */
  amount: number;
  currencyCode: string;
  items: CloseOutDuplicateRow[];
}

/** GET /close-out: the live month-end checklist for the account's current financial month. */
export interface CloseOutChecklist {
  /** YYYY-MM-DD, local calendar day. */
  periodStart: string;
  periodEnd: string;
  /** Whole days from today to `periodEnd` (0 on the last day). */
  daysLeft: number;
  steps: CloseOutStep[];
  /** What the `duplicates` count stands for. Absent from an API older than ABA-1037. */
  duplicateGroups?: CloseOutDuplicateGroup[];
  /** What the `recurring_missing` count stands for. Absent from an API older than ABA-1037. */
  missingRecurring?: BillChecklistItem[];
  hasWork: boolean;
}
