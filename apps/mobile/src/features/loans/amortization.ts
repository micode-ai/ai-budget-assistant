/**
 * Annuity amortisation for bank loans. Pure; the schedule is an estimate that assumes every
 * instalment is paid on time. Contract: docs/contracts/loan-and-mortgage-schedule.md.
 */
import type { Loan, LoanOverpayment, LoanPayment, LoanRateChange } from '@budget/shared-types';

export type LoanTerms = Pick<
  Loan,
  'principal' | 'annualRate' | 'termMonths' | 'startDate' | 'paymentDay' | 'balanceOverride' | 'balanceAsOf'
> & {
  rateChanges?: LoanRateChange[]; // absent from an API older than rate changes
  overpayments?: LoanOverpayment[]; // likewise
};

export interface ScheduleRow {
  index: number; // 1-based
  date: string; // YYYY-MM-DD
  payment: number;
  interest: number;
  principal: number;
  balance: number; // after this instalment
  annualRate: number;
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
const MAX_INSTALMENTS = 600;
const RESIDUE_SHARE = 0.05;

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

type Amounts = Pick<ScheduleRow, 'payment' | 'interest' | 'principal' | 'balance'>;

/** One month: interest, then the instalment's rest off the balance. A `last` row takes everything left. */
function payOne(left: number, annualRate: number, instalment: number, last: boolean): Amounts {
  const interest = cents(left * (annualRate / 1200));
  const principal = last || left + interest <= instalment ? left : cents(instalment - interest);
  return { payment: cents(principal + interest), interest, principal, balance: cents(left - principal) };
}

/** How many instalments of this size clear the balance. */
function instalmentsToClear(balance: number, annualRate: number, instalment: number): number {
  let left = balance;
  let count = 0;
  // A few cents of rounding don't earn a month of their own: the last instalment takes them.
  while (left > instalment * RESIDUE_SHARE && count < MAX_INSTALMENTS) {
    left = payOne(left, annualRate, instalment, false).balance;
    count++;
  }
  return count;
}

type ScheduleEvent = { date: string; change?: LoanRateChange; extra?: LoanOverpayment; balance?: number };

// On one day: the rate, then the money paid, then the bank's balance (which already includes it).
const eventOrder = (event: ScheduleEvent) => (event.change ? 0 : event.extra ? 1 : 2);

/**
 * Month by month. A rate change, an overpayment or a true-up takes effect from the first instalment
 * dated after it. A change or an overpayment keeps the term (new instalment) or the instalment (new
 * end); a true-up re-amortises the bank's balance over what is left of the term, past it as one instalment.
 */
export function buildSchedule(loan: LoanTerms): ScheduleRow[] {
  const { principal, termMonths, startDate, paymentDay, balanceOverride, balanceAsOf, rateChanges = [] } = loan;

  const events: ScheduleEvent[] = rateChanges.map((change) => ({ date: change.date, change }));
  for (const extra of loan.overpayments ?? []) events.push({ date: extra.date, extra });
  if (balanceOverride != null && balanceAsOf != null) events.push({ date: balanceAsOf, balance: balanceOverride });
  events.sort((a, b) => a.date.localeCompare(b.date) || eventOrder(a) - eventOrder(b));

  const rows: ScheduleRow[] = [];
  let rate = loan.annualRate;
  let left = principal;
  let end = termMonths; // the number of the last instalment
  let instalment = annuityPayment(left, rate, end);
  let charged = instalment; // the one actually paid last, or set by a true-up
  let next = 0; // the first event not yet applied

  for (let k = 1; (left > 0 && k <= end) || next < events.length; k++) {
    const date = instalmentDate(startDate, paymentDay, k);
    for (; next < events.length && events[next].date < date; next++) {
      const { change, extra, balance } = events[next];
      if (change) rate = change.annualRate;
      else if (extra) {
        left = cents(Math.max(0, left - extra.amount));
        if (left === 0) continue; // repaid: nothing to recompute
      } else left = balance!;
      end = Math.max(end, k);
      // Keeping the instalment only works while it still covers the interest. After an overpayment it
      // is the scheduled one, which already reflects a rate change from the same month.
      const held = extra ? instalment : charged;
      if ((change ?? extra)?.keep === 'instalment' && held > cents(left * (rate / 1200))) {
        instalment = held;
        end = Math.min(MAX_INSTALMENTS, k - 1 + instalmentsToClear(left, rate, instalment));
        end = Math.max(end, k);
      } else {
        instalment = annuityPayment(left, rate, end - k + 1);
      }
      if (!change) charged = instalment;
    }
    if (left > 0 && k <= end) {
      const row = payOne(left, rate, instalment, k === end);
      left = row.balance;
      charged = instalment;
      rows.push({ index: k, date, ...row, annualRate: rate });
    }
  }
  return rows;
}

export interface RateChangeEffect {
  change: LoanRateChange;
  /** The first instalment at the new rate, without the change and with it; null when none follows. */
  before: number | null;
  after: number | null;
  payoffBefore: string | null;
  payoffAfter: string | null;
}

/** What each change did, given the ones before it. */
export function rateChangeEffects(loan: LoanTerms): RateChangeEffect[] {
  const changes = [...(loan.rateChanges ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  let without = buildSchedule({ ...loan, rateChanges: [] });
  return changes.map((change, i) => {
    const withIt = buildSchedule({ ...loan, rateChanges: changes.slice(0, i + 1) });
    const at = withIt.findIndex((row) => row.date > change.date);
    const effect = {
      change,
      before: without[at]?.payment ?? null,
      after: withIt[at]?.payment ?? null,
      payoffBefore: without[without.length - 1]?.date ?? null,
      payoffAfter: withIt[withIt.length - 1]?.date ?? null,
    };
    without = withIt;
    return effect;
  });
}

export interface OverpaymentRecord {
  overpayment: LoanOverpayment;
  interestSaved: number;
  monthsSaved: number;
}

export interface OverpaymentHistory {
  records: OverpaymentRecord[];
  interestSaved: number;
  monthsSaved: number;
}

/**
 * What each recorded overpayment saved over the life of the loan, given the earlier ones. Computed from
 * the terms: a bank balance entered after the first of them already contains the payments, and using it
 * in the "without" schedule would hide the saving.
 */
export function overpaymentHistory(loan: LoanTerms): OverpaymentHistory {
  const paid = [...(loan.overpayments ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  if (!paid.length) return { records: [], interestSaved: 0, monthsSaved: 0 };
  const earlierBalance = loan.balanceAsOf != null && loan.balanceAsOf < paid[0].date;
  const terms = earlierBalance ? loan : { ...loan, balanceOverride: null, balanceAsOf: null };
  const totals = (count: number) => {
    const rows = buildSchedule({ ...terms, overpayments: paid.slice(0, count) });
    return { months: rows.length, interest: rows.reduce((sum, row) => sum + row.interest, 0) };
  };

  const steps = [totals(0), ...paid.map((_, i) => totals(i + 1))];
  const saved = (from: number, to: number) => ({
    interestSaved: cents(steps[from].interest - steps[to].interest),
    monthsSaved: steps[from].months - steps[to].months,
  });
  return {
    records: paid.map((overpayment, i) => ({ overpayment, ...saved(i, i + 1) })),
    ...saved(0, paid.length),
  };
}

export function loanStatus(loan: LoanTerms, today: string): LoanStatus {
  const rows = buildSchedule(loan);
  const paid = rows.filter((row) => row.date <= today);
  const upcoming = rows.slice(paid.length);
  const { principal, balanceOverride, balanceAsOf } = loan;

  const last = paid[paid.length - 1];
  const truedUp =
    balanceOverride != null && balanceAsOf != null && balanceAsOf <= today && (!last || last.date <= balanceAsOf);
  // Money paid since the last figure above is off the balance already. A row covers what was paid
  // before its day; the bank's balance also covers its own day.
  const since = (loan.overpayments ?? []).filter(
    (o) => o.date <= today && (truedUp ? o.date > balanceAsOf : !last || o.date >= last.date),
  );
  const base = truedUp ? balanceOverride : last ? last.balance : principal;
  const remaining = cents(Math.max(0, base - since.reduce((sum, o) => sum + o.amount, 0)));
  const clearedOn = remaining === 0 && since.length ? since.map((o) => o.date).sort()[since.length - 1] : null;

  return {
    remaining,
    interestPaid: cents(paid.reduce((sum, row) => sum + row.interest, 0)),
    percentRepaid: Math.min(100, Math.max(0, Math.round(((principal - remaining) / principal) * 100))),
    paidCount: paid.length,
    next: remaining > 0 ? (upcoming[0] ?? null) : null,
    payoffDate: clearedOn ?? (rows.length ? rows[rows.length - 1].date : balanceAsOf),
    monthsLeft: remaining > 0 ? upcoming.length : 0,
  };
}

/** Paying `extra` on top of every coming instalment: the scheduled amounts stay, the term shortens. */
export function overpaymentEffect(loan: LoanTerms, extra: number, today: string): OverpaymentEffect {
  const { remaining, next, payoffDate } = loanStatus(loan, today);
  if (!next || !(extra > 0)) return { ...NO_EFFECT, payoffDate };

  const coming = buildSchedule(loan).filter((row) => row.index >= next.index);
  const interestOf = (rows: Amounts[]) => rows.reduce((sum, row) => sum + row.interest, 0);
  const faster: Amounts[] = [];
  let left = remaining;
  for (let i = 0; i < coming.length && left > 0; i++) {
    const row = payOne(left, coming[i].annualRate, coming[i].payment + extra, i === coming.length - 1);
    left = row.balance;
    faster.push(row);
  }

  return {
    payoffDate: instalmentDate(loan.startDate, loan.paymentDay, next.index - 1 + faster.length),
    monthsSaved: coming.length - faster.length,
    interestSaved: cents(interestOf(coming) - interestOf(faster)),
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
