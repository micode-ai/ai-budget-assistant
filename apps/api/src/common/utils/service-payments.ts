/**
 * Pairs a plan's payments with expenses that are already recorded, and adds up what each household service cost.
 * Pure: shared by the plan's "link recorded expenses" offer and the cost statistics, so the two agree.
 */

const DAY_MS = 86_400_000;
/** How far from its date a payment is looked for: people pay a bill weeks late more often than early. */
export const MATCH_EARLY_DAYS = 15;
export const MATCH_LATE_DAYS = 31;

/** A supplier's table and the transfer often differ by a rounding: 1 unit, or 1% of a large amount. */
export const matchTolerance = (amount: number) => Math.max(1, amount * 0.01);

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
 * Same currency, amount within `matchTolerance`, date in the window above; each expense and payment is used once.
 * Pairs that `prefers` accepts go first, then equal amounts, then the closest dates.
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
          Math.abs(cents(e.amount) - cents(payment.amount)) <= cents(matchTolerance(payment.amount)) &&
          e.currencyCode === payment.currencyCode &&
          e.date.getTime() >= payment.dueDate.getTime() - MATCH_EARLY_DAYS * DAY_MS &&
          e.date.getTime() < payment.dueDate.getTime() + (MATCH_LATE_DAYS + 1) * DAY_MS,
      )
      .map((expense) => ({
        payment,
        expense,
        preferred: prefers(payment, expense),
        exact: cents(expense.amount) === cents(payment.amount),
        gap: Math.abs(expense.date.getTime() - payment.dueDate.getTime()),
      })),
  );
  pairs.sort((a, b) => Number(b.preferred) - Number(a.preferred) || Number(b.exact) - Number(a.exact) || a.gap - b.gap);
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
  name: string;
  /** Null when it was paid before the plan was entered, so no expense is known. */
  expenseId: string | null;
}

export interface CostExpense extends MatchExpense {
  title: string;
  /** Chosen by a user for this one expense; `none` = not a bill. */
  chosen: string | null;
  /** The kind of its utility reading, if it has one. */
  readingKind: string | null;
  /** Chosen by a user for the supplier; `none` = not a bill. */
  supplier: string | null;
  /** Read from its name (`detectService`). */
  detected: string | null;
  /** In the bills category: shown under `other` when nothing says what it is for. */
  inBills: boolean;
}

export interface CostBill {
  expenseId: string | null;
  title: string;
  date: string;
  amount: number;
}

export interface ServiceCosts {
  service: string;
  /** Oldest first; only months with a payment. */
  months: { month: string; amount: number; bills: CostBill[] }[];
  total: number;
}

const round = (n: number) => Math.round(n * 100) / 100;
const dayOf = (d: Date) => d.toISOString().slice(0, 10);

/**
 * What each service cost per month of payment. An expense counts once, under the first of: the user's choice for
 * it, its reading's kind, the plan it pays, the user's choice for the supplier, its name, `other`. A paid payment
 * with no expense counts with its own amount, unless a bill that matches it (`matchPayments`) is recorded: then
 * that expense is it. `convert` returns null for an unknown rate.
 */
export function serviceCosts(
  payments: CostPayment[],
  expenses: CostExpense[],
  convert: (amount: number, currency: string) => number | null,
): { services: ServiceCosts[]; ignored: CostBill[] } {
  const sums = new Map<string, Map<string, CostBill[]>>();
  const bill = (expenseId: string | null, title: string, date: Date, amount: number, currency: string): CostBill | null => {
    const value = convert(amount, currency);
    return value === null || value <= 0 ? null : { expenseId, title, date: dayOf(date), amount: value };
  };
  const add = (service: string, b: CostBill | null) => {
    if (!b) return;
    const months = sums.get(service) ?? new Map<string, CostBill[]>();
    const month = b.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), b]);
    sums.set(service, months);
  };

  const planOf = new Map<string, string>();
  for (const p of payments) if (p.expenseId) planOf.set(p.expenseId, p.service);
  const own = (e: CostExpense) => e.chosen ?? e.readingKind ?? planOf.get(e.id) ?? e.supplier ?? e.detected ?? (e.inBills ? 'other' : null);
  const loose = payments.filter((p) => !p.expenseId);
  const free = expenses.filter((e) => !planOf.has(e.id) && own(e) !== null && own(e) !== 'none');
  const matches = matchPayments(loose, free, (p, e) => own(e) === p.service);
  const matched = new Set(matches.map((m) => m.payment.id));
  for (const { payment, expense } of matches) planOf.set(expense.id, payment.service);

  for (const p of loose) if (!matched.has(p.id)) add(p.service, bill(null, p.name, p.dueDate, p.amount, p.currencyCode));
  const ignored: CostBill[] = [];
  for (const e of expenses) {
    const service = own(e);
    if (service === null) continue;
    const b = bill(e.id, e.title, e.date, e.amount, e.currencyCode);
    if (service !== 'none') add(service, b);
    else if (b) ignored.push(b);
  }

  const total = (bills: CostBill[]) => bills.reduce((sum, b) => sum + b.amount, 0);
  const newest = (a: CostBill, b: CostBill) => b.date.localeCompare(a.date);
  const shown = (b: CostBill) => ({ ...b, amount: round(b.amount) });
  return {
    services: [...sums.entries()]
      .map(([service, months]) => ({
        service,
        months: [...months.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month, bills]) => ({ month, amount: round(total(bills)), bills: [...bills].sort(newest).map(shown) })),
        total: round(total([...months.values()].flat())),
      }))
      .sort((a, b) => b.total - a.total),
    ignored: ignored.sort(newest).map(shown),
  };
}
