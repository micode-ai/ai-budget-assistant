export type LoanRateType = 'fixed' | 'variable';

/** What the bank holds constant when the rate changes. */
export type LoanRateKeep = 'term' | 'instalment';

export interface LoanRateChange {
  date: string; // YYYY-MM-DD, the day the new rate applies from
  annualRate: number; // percent per year
  keep: LoanRateKeep;
}

/** Money paid on top of the instalments. `keep`: 'instalment' shortens the term, 'term' lowers it. */
export interface LoanOverpayment {
  date: string; // YYYY-MM-DD, the day the bank took the money
  amount: number; // in the loan's currency
  keep: LoanRateKeep;
  expenseId?: string | null; // the expense that paid it
}

/** An expense that could be the one behind an overpayment. */
export interface LoanOverpaymentCandidate {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  title: string;
}

export interface LoanPayment {
  date: string; // YYYY-MM-DD
  amount: number;
}

/** A bank loan or mortgage. The amortisation schedule is computed on the device from these terms. */
export interface Loan {
  id: string;
  accountId: string;
  name: string;
  principal: number;
  currencyCode: string;
  annualRate: number; // percent per year, the rate the loan started with
  /** Later rates, ascending by date. */
  rateChanges: LoanRateChange[];
  /** Recorded overpayments, ascending by date. */
  overpayments: LoanOverpayment[];
  termMonths: number;
  startDate: string; // YYYY-MM-DD, disbursement
  paymentDay: number; // 1..31, clamped to the month
  rateType: LoanRateType;
  matchText: string | null;
  balanceOverride: number | null;
  balanceAsOf: string | null;
  /** Expenses matched by `matchText`. Read-only. */
  payments: LoanPayment[];
  createdAt: string;
  updatedAt: string;
}
