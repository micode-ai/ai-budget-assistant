export type LoanRateType = 'fixed' | 'variable';

/** What the bank holds constant when the rate changes. */
export type LoanRateKeep = 'term' | 'instalment';

export interface LoanRateChange {
  date: string; // YYYY-MM-DD, the day the new rate applies from
  annualRate: number; // percent per year
  keep: LoanRateKeep;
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
