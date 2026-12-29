/**
 * Pure matching for the monthly bills checklist. A bill is ticked only when an
 * expense matches it by NAME and by amount band; a category-only or
 * out-of-band match is a suggestion and never ticks (false auto-ticks hide a
 * missed bill). docs/contracts/monthly-bills-checklist.md.
 *
 * Recurring bills (ABA-945) are variable by nature — water, electricity, gas —
 * so they tick on an expense of the same series, or on a name match at ANY
 * amount (`anyAmount`). Subscriptions keep the band.
 */

export interface BillInput {
  key: string;
  label: string;
  dueDate: Date;
  amount: number;
  currencyCode: string;
  categoryId?: string | null;
  /** Variable bill: a name match ticks at any amount (recurring series). */
  anyAmount?: boolean;
  /** Recurring series id: an expense of the same series always ticks it. */
  recurringId?: string | null;
}

export interface BillExpense {
  id: string;
  amount: number;
  currencyCode: string;
  date: Date;
  description?: string | null;
  merchant?: string | null;
  categoryId?: string | null;
  recurringId?: string | null;
}

export interface BillMatch {
  status: 'paid' | 'suggested' | 'none';
  expenseId?: string;
}

/** A payment may land up to this many days before the due date and still count. */
export const EARLY_PAY_DAYS = 10;
export const AMOUNT_BAND_RATIO = 0.25;
export const AMOUNT_BAND_MIN = 1;
const DAY_MS = 86_400_000;

export function normalizeName(s: string | null | undefined): string {
  return (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** A shorter name must be a whole word: "gaz" is inside "magazyn" (ABA-1038). */
const MIN_PARTIAL_NAME = 5;

function containsName(text: string, name: string): boolean {
  return name.length < MIN_PARTIAL_NAME ? ` ${text} `.includes(` ${name} `) : text.includes(name);
}

export function namesMatch(label: string, ...candidates: Array<string | null | undefined>): boolean {
  const l = normalizeName(label);
  if (l.length < 3) return false;
  return candidates.some((c) => {
    const n = normalizeName(c);
    return n.length >= 3 && (containsName(n, l) || containsName(l, n));
  });
}

export function inAmountBand(billAmount: number, paid: number): boolean {
  const tol = Math.max(billAmount * AMOUNT_BAND_RATIO, AMOUNT_BAND_MIN);
  return Math.abs(paid - billAmount) <= tol;
}

/** Match one bill against the expenses still free (not yet claimed by another bill). */
export function matchBill(bill: BillInput, expenses: BillExpense[], periodStart: Date, periodEnd: Date): BillMatch {
  const earliest = Math.max(periodStart.getTime(), bill.dueDate.getTime() - EARLY_PAY_DAYS * DAY_MS);
  let suggested: string | undefined;
  for (const e of expenses) {
    const t = e.date.getTime();
    if (t < earliest || t > periodEnd.getTime()) continue;
    // An instance of the same series is the payment, whatever its currency or amount.
    if (bill.recurringId && e.recurringId === bill.recurringId) return { status: 'paid', expenseId: e.id };
    if (e.currencyCode !== bill.currencyCode) continue;
    const named = namesMatch(bill.label, e.merchant, e.description);
    if (named && (bill.anyAmount || inAmountBand(bill.amount, e.amount))) return { status: 'paid', expenseId: e.id };
    if (!suggested && (named || (bill.categoryId && e.categoryId === bill.categoryId && inAmountBand(bill.amount, e.amount)))) {
      suggested = e.id;
    }
  }
  return suggested ? { status: 'suggested', expenseId: suggested } : { status: 'none' };
}

export interface ResolvedBill extends BillInput {
  status: 'paid' | 'due' | 'overdue';
  paidExpenseId?: string;
  suggestedExpenseId?: string;
}

/**
 * Resolve every bill, in due-date order, each expense settling at most one bill. An expense of a series settles
 * its own series first: by name "Gaz" would take the payment of "G.EN. GAZ ENERGIA" due later.
 */
export function resolveBills(bills: BillInput[], expenses: BillExpense[], today: Date, periodStart: Date, periodEnd: Date): ResolvedBill[] {
  const free = [...expenses].sort((a, b) => a.date.getTime() - b.date.getTime());
  const sorted = [...bills].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime() || a.label.localeCompare(b.label));
  const take = (id?: string) => free.splice(free.findIndex((e) => e.id === id), 1);
  const own = new Map<BillInput, BillMatch>();
  for (const bill of sorted) {
    if (!bill.recurringId) continue;
    const m = matchBill(bill, free.filter((e) => e.recurringId === bill.recurringId), periodStart, periodEnd);
    if (m.status !== 'paid') continue;
    own.set(bill, m);
    take(m.expenseId);
  }
  return sorted.map((bill) => {
    const m = own.get(bill) ?? matchBill(bill, free, periodStart, periodEnd);
    if (m.status === 'paid') {
      if (!own.has(bill)) take(m.expenseId);
      return { ...bill, status: 'paid', paidExpenseId: m.expenseId };
    }
    return {
      ...bill,
      status: bill.dueDate.getTime() < today.getTime() ? 'overdue' : 'due',
      ...(m.status === 'suggested' ? { suggestedExpenseId: m.expenseId } : {}),
    };
  });
}
