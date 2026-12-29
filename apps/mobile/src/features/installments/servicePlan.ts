import type { Expense, ServiceKind } from '@budget/shared-types';
import type { CreateInstallmentPlanInput } from '@/services/installments.api';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { seriesStatus } from '@/features/expenses/seriesStatus';
import { INSTALLMENT_MAX_PAYMENTS, INSTALLMENT_NAME_MAX } from './installmentDisplay';

/** Pure form logic of an advance-payment plan: a supplier's table of payments for gas, internet, rent... */

export const SERVICE_KINDS = [
  'electricity', 'gas', 'water', 'heating', 'internet', 'phone', 'waste', 'rent', 'insurance', 'other',
] as const satisfies readonly ServiceKind[];

const UTILITY_KINDS: readonly string[] = ['electricity', 'gas', 'water', 'heating'];

export const serviceLabelKey = (kind: ServiceKind) =>
  UTILITY_KINDS.includes(kind) ? `utilities.kinds.${kind}` : `servicePlans.kinds.${kind}`;

/** Names the Telegram bot gives a plan whose document names no supplier, in its 11 languages (`planDefaultName`). */
const UNNAMED = new Set([
  'Payment plan', 'План оплат', 'Zahlungsplan', 'Plan de pago', 'Échéancier', 'Plan płatności', 'План аплат',
  'Betaalschema', 'Plano de pagamento',
]);

/** The plan's name; an unnamed one is called after its service, in the app's language and not the bot's. */
export function planTitle(name: string, service: ServiceKind | null | undefined, t: (key: string) => string): string {
  if (!UNNAMED.has(name)) return name;
  return service && service !== 'other' ? t(serviceLabelKey(service)) : t('servicePlans.detailTitle');
}

export interface PlanRow {
  key: string;
  dueDate: string;
  /** As typed. */
  amount: string;
  paid: boolean;
}

let nextKey = 0;
const row = (dueDate: string, amount: string, today: string): PlanRow => ({
  key: `row${nextKey++}`,
  dueDate,
  amount,
  // A date that has passed was most likely paid before the plan was entered; the user can untick it.
  paid: dueDate < today,
});

export function rowsFromPayments(payments: { dueDate: string; amount: number }[], today: string): PlanRow[] {
  return payments.map((p) => row(p.dueDate, p.amount.toFixed(2), today));
}

/** The same calendar day `n` months later, clamped to the month's last day and counted from `first`. */
function monthsLater(first: string, n: number): string {
  const d = fromDateInputValue(first, new Date(2000, 0, 1, 12)) as Date;
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return toDateInputValue(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last), 12));
}

export function evenRows(amount: number, count: number, first: string, today: string): PlanRow[] {
  return Array.from({ length: count }, (_, i) => row(monthsLater(first, i), amount.toFixed(2), today));
}

/** One more row a month after the last one, with its amount. */
export function addRow(rows: PlanRow[], today: string): PlanRow[] {
  const last = rows.reduce<PlanRow | null>((m, r) => (!m || r.dueDate > m.dueDate ? r : m), null);
  return [...rows, last ? row(monthsLater(last.dueDate, 1), last.amount, today) : row(today, '', today)];
}

export interface ServicePlanValues {
  service: ServiceKind;
  name: string;
  /** Used when the name is left empty. */
  fallbackName: string;
  propertyLabel: string;
  currencyCode: string;
  categoryId: string | null;
  rows: PlanRow[];
}

export type ServicePlanError = { code: 'noRows' } | { code: 'rowInvalid'; seq: number };

export function buildServicePlanInput(
  v: ServicePlanValues,
  parse: (text: string) => number,
): { ok: true; input: CreateInstallmentPlanInput } | { ok: false; error: ServicePlanError } {
  if (v.rows.length === 0) return { ok: false, error: { code: 'noRows' } };
  const payments = v.rows.map((r) => ({
    dueDate: r.dueDate,
    amount: Math.round(parse(r.amount) * 100) / 100,
    ...(r.paid ? { paid: true } : {}),
  }));
  const bad = payments.findIndex((p) => !(p.amount > 0));
  if (bad >= 0) return { ok: false, error: { code: 'rowInvalid', seq: bad + 1 } };
  const propertyLabel = v.propertyLabel.trim();
  return {
    ok: true,
    input: {
      name: (v.name.trim() || v.fallbackName).slice(0, INSTALLMENT_NAME_MAX),
      currencyCode: v.currencyCode,
      service: v.service,
      payments: payments.slice(0, INSTALLMENT_MAX_PAYMENTS),
      ...(propertyLabel ? { propertyLabel } : {}),
      ...(v.categoryId ? { categoryId: v.categoryId } : {}),
    },
  };
}

type SeriesExpense = Pick<
  Expense,
  'id' | 'recurringId' | 'recurringPeriod' | 'recurringEndsOn' | 'isRecurring' | 'date' | 'isDeleted' | 'categoryId' | 'merchant' | 'description' | 'amount' | 'currencyCode'
>;

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3);

/**
 * Repeating expenses this plan may replace: still running, in the plan's category or sharing a word with
 * its name. Left running, the same bill is expected twice.
 */
export function overlappingSeries<T extends SeriesExpense>(
  expenses: readonly T[],
  plan: { name: string; categoryId: string | null },
  now: Date,
): T[] {
  const latest = new Map<string, T>();
  for (const e of expenses) {
    if (!e.isRecurring || !e.recurringId || !e.recurringPeriod || e.isDeleted) continue;
    const seen = latest.get(e.recurringId);
    if (!seen || new Date(e.date) > new Date(seen.date)) latest.set(e.recurringId, e);
  }
  const wanted = new Set(words(plan.name));
  return [...latest.values()].filter((e) => {
    if (seriesStatus(e, [], now).left === 0) return false;
    if (plan.categoryId && e.categoryId === plan.categoryId) return true;
    return words(`${e.merchant ?? ''} ${e.description ?? ''}`).some((w) => wanted.has(w));
  });
}
