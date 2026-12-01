export type CloseOutStepKey = 'uncategorized' | 'duplicates' | 'recurring_missing';

export interface CloseOutStep {
  key: CloseOutStepKey;
  /** Items still needing attention; 0 means the step is done. */
  count: number;
}

/** GET /close-out: the live month-end checklist for the account's current financial month. */
export interface CloseOutChecklist {
  /** YYYY-MM-DD, local calendar day. */
  periodStart: string;
  periodEnd: string;
  /** Whole days from today to `periodEnd` (0 on the last day). */
  daysLeft: number;
  steps: CloseOutStep[];
  hasWork: boolean;
}
