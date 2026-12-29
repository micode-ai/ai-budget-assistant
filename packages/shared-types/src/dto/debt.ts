import type { DebtSummary } from '../entities';

/** Reminder settings of one debt; no stored row means both defaults. */
export interface DebtFollowUp {
  debtId: string;
  clientId: string | null;
  /** `YYYY-MM-DD`, null = not snoozed. */
  snoozedUntil: string | null;
  muted: boolean;
}

export interface UpdateDebtFollowUpDto {
  snoozedUntil?: string | null;
  muted?: boolean;
}

export interface DebtSummaryResponse {
  lent: DebtSummary[];
  borrowed: DebtSummary[];
  totals: {
    totalLent: number;
    totalBorrowed: number;
    totalLentRemaining: number;
    totalBorrowedRemaining: number;
    currencyCode: string;
    /** True when a debt with no known exchange rate was left out of the totals. */
    fxApproximate?: boolean;
  };
}
