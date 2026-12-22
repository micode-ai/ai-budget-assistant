/**
 * Annuity amortisation for bank loans. Pure; the schedule is an estimate that assumes every
 * instalment is paid on time. Contract: docs/contracts/loan-and-mortgage-schedule.md.
 */
import type { Loan, LoanPayment } from '@budget/shared-types';

export type LoanTerms = Pick<
  Loan,
  'principal' | 'annualRate' | 'termMonths' | 'startDate' | 'paymentDay' | 'balanceOverride' | 'balanceAsOf'
>;

export interface ScheduleRow {
  index: number; // 1-based
  date: string; // YYYY-MM-DD
  payment: number;
  interest: number;
  principal: number;
  balance: number; // after this instalment
}

export interface LoanStatus {
  remaining: number;
  interestPaid: number;
  percentRepaid: number;
  paidCount: number;
  next: ScheduleRow | null;
  payoffDate: string | null;
  monthsLeft: number;
}

export interface OverpaymentEffect {
  payoffDate: string | null;
  monthsSaved: number;
  interestSaved: number;
}

const NO_EFFECT: OverpaymentEffect = { payoffDate: null, monthsSaved: 0, interestSaved: 0 };
const MATCH_WINDOW_DAYS = 15;
const MATCH_MIN_SHARE = 0.9;

const cents = (value: number) => Math.round(value * 100) / 100;

/** The k-th instalment falls in the k-th month after disbursement, on the payment day or the month's last. */
export function instalmentDate(startDate: string, paymentDay: number, k: number): string {
  const [year, month] = startDate.split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1 + k, 1));
  const y = first.getUTCFullYear();
  const m = first.getUTCMonth();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const day = Math.min(paymentDay, lastDay);
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function annuityPayment(balance: number, annualRate: number, months: number): number {
  const r = annualRate / 1200;
  if (months <= 0) return cents(balance);
  if (r === 0) return cents(balance / months);
  return cents((balance * r) / (1 - Math.pow(1 + r, -months)));
}

/** Pays `balance` down with a fixed instalment, at most `months` rows; the last one takes the rest. */
function amortise(balance: number, annualRate: number, instalment: number, months: number) {
  const r = annualRate / 1200;
  const rows: Omit<ScheduleRow, 'index' | 'date'>[] = [];
  let left = balance;
  for (let i = 1; i <= months && left > 0; i++) {
    const interest = cents(left * r);
    const last = i === months || left + interest <= instalment;
    const principal = last ? left : cents(instalment - interest);
    left = cents(left - principal);
    rows.push({ payment: cents(principal + interest), interest, principal, balance: left });
  }
  return rows;
}

export function buildSchedule(loan: LoanTerms): ScheduleRow[] {
  const { principal, annualRate, termMonths, startDate, paymentDay, balanceOverride, balanceAsOf } = loan;
  const dated = (rows: ReturnType<typeof amortise>, from: number): ScheduleRow[] =>
    rows.map((row, i) => ({
      ...row,
      index: from + i + 1,
      date: instalmentDate(startDate, paymentDay, from + i + 1),
    }));

  const original = dated(
    amortise(principal, annualRate, annuityPayment(principal, annualRate, termMonths), termMonths),
    0,
  );
  if (balanceOverride == null || balanceAsOf == null) return original;

  // Trued up: keep the history, re-amortise the bank's balance over the remaining term.
  const history = original.filter((row) => row.date <= balanceAsOf);
  const left = Math.max(1, termMonths - history.length);
  const rest = amortise(balanceOverride, annualRate, annuityPayment(balanceOverride, annualRate, left), left);
  // Past the original term the bank's balance is still owed, so the next date follows `balanceAsOf`.
  let from = history.length;
  while (instalmentDate(startDate, paymentDay, from + 1) <= balanceAsOf) from++;
  return [...history, ...dated(rest, from)];
}

export function loanStatus(loan: LoanTerms, today: string): LoanStatus {
  const rows = buildSchedule(loan);
  const paid = rows.filter((row) => row.date <= today);
  const upcoming = rows.slice(paid.length);
  const { principal, balanceOverride, balanceAsOf } = loan;

  const last = paid[paid.length - 1];
  const truedUp =
    balanceOverride != null && balanceAsOf != null && balanceAsOf <= today && (!last || last.date <= balanceAsOf);
  const remaining = truedUp ? balanceOverride : last ? last.balance : principal;

  return {
    remaining,
    interestPaid: cents(paid.reduce((sum, row) => sum + row.interest, 0)),
    percentRepaid: Math.min(100, Math.max(0, Math.round(((principal - remaining) / principal) * 100))),
    paidCount: paid.length,
    next: remaining > 0 ? (upcoming[0] ?? null) : null,
    payoffDate: rows.length ? rows[rows.length - 1].date : balanceAsOf,
    monthsLeft: remaining > 0 ? upcoming.length : 0,
  };
}

/** Paying `extra` on top of every coming instalment: the instalment stays, the term shortens. */
export function overpaymentEffect(loan: LoanTerms, extra: number, today: string): OverpaymentEffect {
  const { remaining, next, monthsLeft, payoffDate } = loanStatus(loan, today);
  if (!next || !(extra > 0)) return { ...NO_EFFECT, payoffDate };

  const interestOf = (rows: ReturnType<typeof amortise>) => rows.reduce((sum, row) => sum + row.interest, 0);
  const base = amortise(remaining, loan.annualRate, next.payment, monthsLeft);
  const faster = amortise(remaining, loan.annualRate, next.payment + extra, monthsLeft);

  return {
    payoffDate: instalmentDate(loan.startDate, loan.paymentDay, next.index - 1 + faster.length),
    monthsSaved: base.length - faster.length,
    interestSaved: cents(interestOf(base) - interestOf(faster)),
  };
}

/**
 * A typed amount or rate: spaces are grouping, one comma or dot is the decimal mark. NaN for anything
 * else, so "250,000" is refused instead of being read as 250.
 */
export function parseLoanNumber(text: string, decimals = 2): number {
  const compact = text.replace(/\s/g, '');
  return new RegExp(`^\\d+([.,]\\d{1,${decimals}})?$`).test(compact) ? Number(compact.replace(',', '.')) : NaN;
}

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

/** Which instalments have a matching bank payment. One payment marks at most one instalment. */
export function matchedInstalments(rows: ScheduleRow[], payments: LoanPayment[]): Set<number> {
  const matched = new Set<number>();
  for (const payment of [...payments].sort((a, b) => a.date.localeCompare(b.date))) {
    const paidOn = dayNumber(payment.date);
    let best: ScheduleRow | null = null;
    let bestGap = MATCH_WINDOW_DAYS + 1;
    for (const row of rows) {
      const gap = Math.abs(dayNumber(row.date) - paidOn);
      if (gap < bestGap && !matched.has(row.index) && payment.amount >= row.payment * MATCH_MIN_SHARE) {
        best = row;
        bestGap = gap;
      }
    }
    if (best) matched.add(best.index);
  }
  return matched;
}
