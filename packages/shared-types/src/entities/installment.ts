export type InstallmentIntervalUnit = 'week' | 'month';
export type InstallmentPlanStatus = 'active' | 'completed' | 'cancelled';
export type InstallmentPaymentStatus = 'pending' | 'paid' | 'skipped';

/** What an advance-payment plan pays for. */
export type ServiceKind =
  | 'electricity' | 'gas' | 'water' | 'heating' | 'internet' | 'phone' | 'waste' | 'rent' | 'insurance' | 'other';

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
  /** Early payoff: payments with the same id were paid together by one expense. */
  payoffId?: string | null;
  /** Money paid for the whole payoff group; `amount` keeps the scheduled figure. */
  payoffAmount?: number | null;
  /** The payment (or payoff) linked an expense that already existed; undo leaves it in place. */
  payoffLinked?: boolean;
}

/** An expense that could be the payoff of a plan (GET /installments/:id/payoff-candidates). */
export interface InstallmentPayoffCandidate {
  id: string;
  date: string;
  amount: number;
  title: string;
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
  /** Set for advance payments for a household service; null for a purchase paid in instalments. */
  service?: ServiceKind | null;
  propertyLabel?: string | null;
  /** Sum of the pending payments. */
  remainingAmount: number;
  nextDueDate: string | null;
  payments: InstallmentPayment[];
}

/** A recorded expense that looks like a payment of the plan (`GET /installments/:id/matches`). */
export interface InstallmentMatch {
  paymentId: string;
  seq: number;
  dueDate: string;
  /** Of the expense: it may differ from the schedule by a rounding. */
  amount: number;
  expense: { id: string; date: string; title: string };
  /** The expense repeats: the plan already expects its next payments. */
  repeats: boolean;
  /** The name or the category fits too, not only the amount and the date. */
  likely: boolean;
}

/** One payment in the cost of a service. `expenseId` is null for a plan payment with no recorded expense. */
export interface ServiceBill {
  expenseId: string | null;
  title: string;
  /** `YYYY-MM-DD` */
  date: string;
  amount: number;
}

/** What household services cost over the last 12 months, by the month of payment (`GET /utilities/costs`). */
export interface ServiceCostSummary {
  currencyCode: string;
  fxApproximate: boolean;
  total: number;
  /** Dearest first. `months` are oldest first and only those with a payment. */
  services: { service: ServiceKind; total: number; months: { month: string; amount: number; bills: ServiceBill[] }[] }[];
  /** Expenses the user marked as not a bill, newest first. */
  ignored: ServiceBill[];
}
