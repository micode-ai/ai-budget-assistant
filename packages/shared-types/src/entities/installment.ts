export type InstallmentIntervalUnit = 'week' | 'month';
export type InstallmentPlanStatus = 'active' | 'completed' | 'cancelled';
export type InstallmentPaymentStatus = 'pending' | 'paid' | 'skipped';

/** One scheduled payment of an instalment plan. Dates are `YYYY-MM-DD`. */
export interface InstallmentPayment {
  id: string;
  planId: string;
  seq: number;
  dueDate: string;
  amount: number;
  status: InstallmentPaymentStatus;
  paidAt: string | null;
  expenseId: string | null;
  /**
   * For a paid payment: whether the booked expense is still there ('linked'), was edited, checked
   * against the bank or imported ('changed'), or is gone ('deleted'). Null otherwise.
   */
  expenseState?: 'linked' | 'changed' | 'deleted' | null;
}

/** An instalment / buy-now-pay-later plan (GET /installments). */
export interface InstallmentPlan {
  id: string;
  accountId: string;
  name: string;
  totalAmount: number;
  currencyCode: string;
  paymentCount: number;
  intervalUnit: InstallmentIntervalUnit;
  intervalCount: number;
  firstDueDate: string;
  categoryId: string | null;
  status: InstallmentPlanStatus;
  /** Sum of the pending payments. */
  remainingAmount: number;
  nextDueDate: string | null;
  payments: InstallmentPayment[];
}
