/**
 * Pairs a plan's payments with expenses that are already recorded, and adds up what each household service cost.
 * Pure: shared by the plan's "link recorded expenses" offer and the cost statistics, so the two agree.
 */

const DAY_MS = 86_400_000;
/** A bill is paid before or after its date; a monthly schedule leaves half a month on either side. */
export const PAYMENT_MATCH_DAYS = 15;

export interface MatchPayment {
  id: string;
  dueDate: Date;
  amount: number;
  currencyCode: string;
}

export interface MatchExpense {
  id: string;
  date: Date;
  amount: number;
  currencyCode: string;
}

const cents = (n: number) => Math.round(n * 100);

/**
 * Same amount and currency within `PAYMENT_MATCH_DAYS`; each expense and payment is used once. Pairs that
 * `prefers` accepts go first, then the closest dates.
 */
export function matchPayments<P extends MatchPayment, E extends MatchExpense>(
  payments: P[],
  expenses: E[],
  prefers: (payment: P, expense: E) => boolean = () => false,
): { payment: P; expense: E }[] {
  const pairs = payments.flatMap((payment) =>
    expenses
      .filter(
        (e) =>
          cents(e.amount) === cents(payment.amount) &&
          e.currencyCode === payment.currencyCode &&
          Math.abs(e.date.getTime() - payment.dueDate.getTime()) <= (PAYMENT_MATCH_DAYS + 1) * DAY_MS,
      )
      .map((expense) => ({
        payment,
        expense,
        preferred: prefers(payment, expense),
        gap: Math.abs(expense.date.getTime() - payment.dueDate.getTime()),
      })),
  );
  pairs.sort((a, b) => Number(b.preferred) - Number(a.preferred) || a.gap - b.gap);
  const used = new Set<string>();
  const out: { payment: P; expense: E }[] = [];
  for (const { payment, expense } of pairs) {
    if (used.has(`p${payment.id}`) || used.has(`e${expense.id}`)) continue;
    used.add(`p${payment.id}`).add(`e${expense.id}`);
    out.push({ payment, expense });
  }
  return out;
}

export interface CostPayment extends MatchPayment {
  service: string;
  /** Null when it was paid before the plan was entered, so no expense is known. */
  expenseId: string | null;
}

export interface CostExpense extends MatchExpense {
  /** The kind of its utility reading, if it has one. */
  readingKind: string | null;
}

export interface ServiceCosts {
  service: string;
  /** Oldest first; only months with a payment. */
  months: { month: string; amount: number }[];
  total: number;
}

const monthOf = (d: Date) => d.toISOString().slice(0, 7);

/**
 * What each service cost per month of payment. An expense counts once: under its reading's kind, else under the
 * plan it pays, else as `other`. A paid payment with no expense counts with its own amount, unless a bill with
 * that amount around that date is recorded: then that expense is it. `convert` returns null for an unknown rate.
 */
export function serviceCosts(
  payments: CostPayment[],
  expenses: CostExpense[],
  convert: (amount: number, currency: string) => number | null,
  includeOther: boolean,
): ServiceCosts[] {
  const sums = new Map<string, Map<string, number>>();
  const add = (service: string, date: Date, amount: number, currency: string) => {
    const value = convert(amount, currency);
    if (value === null || value <= 0) return;
    const months = sums.get(service) ?? new Map<string, number>();
    months.set(monthOf(date), (months.get(monthOf(date)) ?? 0) + value);
    sums.set(service, months);
  };

  const serviceOf = new Map<string, string>();
  for (const p of payments) if (p.expenseId) serviceOf.set(p.expenseId, p.service);
  const loose = payments.filter((p) => !p.expenseId);
  const free = expenses.filter((e) => !serviceOf.has(e.id));
  const matches = matchPayments(loose, free, (p, e) => e.readingKind === p.service);
  for (const { payment, expense } of matches) serviceOf.set(expense.id, payment.service);
  const matched = new Set(matches.map((m) => m.payment.id));

  for (const p of loose) if (!matched.has(p.id)) add(p.service, p.dueDate, p.amount, p.currencyCode);
  for (const e of expenses) {
    const service = e.readingKind ?? serviceOf.get(e.id) ?? (includeOther ? 'other' : null);
    if (service) add(service, e.date, e.amount, e.currencyCode);
  }

  const round = (n: number) => Math.round(n * 100) / 100;
  return [...sums.entries()]
    .map(([service, months]) => ({
      service,
      months: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount: round(amount) })),
      total: round([...months.values()].reduce((a, b) => a + b, 0)),
    }))
    .sort((a, b) => b.total - a.total);
}
