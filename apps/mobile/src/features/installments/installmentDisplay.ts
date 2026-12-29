import type { InstallmentIntervalUnit, InstallmentPayment, InstallmentPlan } from '@budget/shared-types';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import type { CreateInstallmentPlanInput, UpdateInstallmentPlanInput } from '@/services/installments.api';

/**
 * Pure display and form logic for instalment plans (ABA-914). Nothing here
 * touches React or the network, so both layouts and the tests share it.
 *
 * Every date on the wire is a `YYYY-MM-DD` calendar day. They are parsed and
 * compared as local calendar days (`fromDateInputValue`), never through
 * `new Date(string)`, which reads them as UTC midnight and shows the previous
 * day anywhere west of Greenwich.
 */

export const INSTALLMENT_MIN_PAYMENTS = 2;
export const INSTALLMENT_MAX_PAYMENTS = 120;
export const INSTALLMENT_MAX_INTERVAL = 12;
export const INSTALLMENT_NAME_MAX = 120;
/** The "committed" figure on the card covers this many days from today. */
export const COMMITTED_WINDOW_DAYS = 30;

export function paidCount(plan: Pick<InstallmentPlan, 'payments'>): number {
  return plan.payments.filter((p) => p.status === 'paid').length;
}

/** The lowest-numbered pending payment — the one "Pay next instalment" pays — or null. */
export function nextPendingPayment(plan: Pick<InstallmentPlan, 'payments'>): InstallmentPayment | null {
  let next: InstallmentPayment | null = null;
  for (const p of plan.payments) {
    if (p.status !== 'pending') continue;
    if (!next || p.seq < next.seq) next = p;
  }
  return next;
}

/** Share of payments already paid, 0..1. Skipped payments count as not paid. */
export function paidRatio(plan: Pick<InstallmentPlan, 'payments' | 'paymentCount'>): number {
  if (plan.paymentCount <= 0) return 0;
  return Math.min(1, paidCount(plan) / plan.paymentCount);
}

/** A pending payment whose due day is before `today` (`YYYY-MM-DD`). String order is date order. */
export function isPaymentOverdue(payment: Pick<InstallmentPayment, 'status' | 'dueDate'>, today: string): boolean {
  return payment.status === 'pending' && payment.dueDate < today;
}

/**
 * Active plans first, soonest next payment on top; then finished plans
 * (completed, then cancelled). Never mutates the input.
 */
export function sortPlans(plans: readonly InstallmentPlan[]): InstallmentPlan[] {
  const rank = (p: InstallmentPlan) => (p.status === 'active' ? 0 : p.status === 'completed' ? 1 : 2);
  return [...plans].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    const da = a.nextDueDate ?? '9999-12-31';
    const db = b.nextDueDate ?? '9999-12-31';
    if (da !== db) return da < db ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export function splitActive(plans: readonly InstallmentPlan[]): {
  active: InstallmentPlan[];
  finished: InstallmentPlan[];
} {
  const sorted = sortPlans(plans);
  return {
    active: sorted.filter((p) => p.status === 'active'),
    finished: sorted.filter((p) => p.status !== 'active'),
  };
}

/** `YYYY-MM-DD` -> a short local date ("5 Dec 2026"); the raw string if it does not parse. */
export function formatPlanDate(value: string | null, locale: string): string {
  if (!value) return '';
  const date = fromDateInputValue(value, new Date(2000, 0, 1, 12));
  if (!date) return value;
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** `[from, to]` as `YYYY-MM-DD`, from today through `days` days ahead. */
export function committedRange(now: Date, days: number = COMMITTED_WINDOW_DAYS): { from: string; to: string } {
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12);
  return { from: toDateInputValue(now), to: toDateInputValue(to) };
}

/** Unpaid payments due in the window, per currency; overdue ones included, they are still owed. */
export function committedOf(plans: readonly InstallmentPlan[], now: Date): { currencyCode: string; amount: number }[] {
  const { to } = committedRange(now);
  const cents = new Map<string, number>();
  for (const plan of plans) {
    for (const p of plan.payments) {
      if (p.status !== 'pending' || p.dueDate > to) continue;
      cents.set(plan.currencyCode, (cents.get(plan.currencyCode) ?? 0) + Math.round(p.amount * 100));
    }
  }
  return [...cents].map(([currencyCode, c]) => ({ currencyCode, amount: c / 100 }));
}

/**
 * The per-payment amount the server will schedule: the total split in cents,
 * the last payment taking the remainder — the same rule as the API's
 * `buildSchedule`, shown in the form as a preview only.
 */
export function previewPayments(totalAmount: number, count: number): { regular: number; last: number } | null {
  if (!Number.isFinite(totalAmount) || !Number.isInteger(count) || count < 1) return null;
  const totalCents = Math.round(totalAmount * 100);
  const base = Math.floor(totalCents / count);
  if (base <= 0) return null;
  return { regular: base / 100, last: (totalCents - base * (count - 1)) / 100 };
}

export interface InstallmentFormValues {
  name: string;
  /** Already parsed by the caller (comma or dot decimal). NaN when the field does not parse. */
  totalAmount: number;
  currencyCode: string;
  paymentCount: string;
  intervalUnit: InstallmentIntervalUnit;
  intervalCount: string;
  firstDueDate: Date;
  categoryId: string | null;
}

export type InstallmentFormError =
  | 'nameRequired'
  | 'amountInvalid'
  | 'countInvalid'
  | 'intervalInvalid'
  | 'amountTooSmall';

/** Validates the create form and builds the request body. Error codes map to `installments.errors.*`. */
export function buildCreateInput(
  v: InstallmentFormValues,
): { ok: true; input: CreateInstallmentPlanInput } | { ok: false; error: InstallmentFormError } {
  const name = v.name.trim();
  if (!name) return { ok: false, error: 'nameRequired' };
  if (!Number.isFinite(v.totalAmount) || v.totalAmount <= 0) return { ok: false, error: 'amountInvalid' };
  const count = Number(v.paymentCount.trim());
  if (!Number.isInteger(count) || count < INSTALLMENT_MIN_PAYMENTS || count > INSTALLMENT_MAX_PAYMENTS) {
    return { ok: false, error: 'countInvalid' };
  }
  const every = Number(v.intervalCount.trim() || '1');
  if (!Number.isInteger(every) || every < 1 || every > INSTALLMENT_MAX_INTERVAL) {
    return { ok: false, error: 'intervalInvalid' };
  }
  const totalAmount = Math.round(v.totalAmount * 100) / 100;
  if (!previewPayments(totalAmount, count)) return { ok: false, error: 'amountTooSmall' };
  return {
    ok: true,
    input: {
      name: name.slice(0, INSTALLMENT_NAME_MAX),
      totalAmount,
      currencyCode: v.currencyCode,
      paymentCount: count,
      intervalUnit: v.intervalUnit,
      intervalCount: every,
      firstDueDate: toDateInputValue(v.firstDueDate),
      ...(v.categoryId ? { categoryId: v.categoryId } : {}),
    },
  };
}

/** Whether this row is where a payoff group is shown and undone from: its highest-numbered payment. */
export function isPayoffAnchor(
  plan: Pick<InstallmentPlan, 'payments'>,
  payment: InstallmentPayment,
): boolean {
  if (!payment.payoffId) return false;
  return !plan.payments.some((p) => p.payoffId === payment.payoffId && p.seq > payment.seq);
}

/**
 * What can be done with a paid payment: 'reopen' when its expense is already deleted, 'undo' for the
 * latest paid one, otherwise nothing. A cancelled plan is closed for both. A payoff is offered once,
 * on its last row, and acts on the whole group.
 */
export function paymentUndoKind(
  plan: Pick<InstallmentPlan, 'status' | 'payments'>,
  payment: InstallmentPayment,
): 'undo' | 'reopen' | null {
  if (plan.status === 'cancelled' || payment.status !== 'paid') return null;
  if (payment.payoffId && !isPayoffAnchor(plan, payment)) return null;
  if (payment.expenseState === 'deleted') return 'reopen';
  const later = plan.payments.some((p) => p.status === 'paid' && p.seq > payment.seq);
  return later ? null : 'undo';
}

export interface InstallmentEditValues {
  name: string;
  /** `undefined` = the user did not touch the category. */
  categoryId: string | null | undefined;
  /** One row per pending payment, in `seq` order. `amount` is already parsed (NaN when it is not a number). */
  payments: { id: string; amount: number; dueDate: string }[];
}

export type InstallmentEditError = 'nameRequired' | 'amountInvalid' | 'datesOrder';

/** Validates the edit form and builds the PATCH body, sending only what differs from the plan. */
export function buildUpdateInput(
  plan: Pick<InstallmentPlan, 'name' | 'payments'>,
  v: InstallmentEditValues,
): { ok: true; input: UpdateInstallmentPlanInput } | { ok: false; error: InstallmentEditError } {
  const name = v.name.trim();
  if (!name) return { ok: false, error: 'nameRequired' };
  if (v.payments.some((p) => !Number.isFinite(p.amount) || Math.round(p.amount * 100) < 1)) {
    return { ok: false, error: 'amountInvalid' };
  }
  // Only a moved date is held to the order (the server does the same).
  const movesDate = v.payments.some((p) => plan.payments.find((c) => c.id === p.id)?.dueDate !== p.dueDate);
  if (movesDate && v.payments.some((p, i) => i > 0 && p.dueDate < v.payments[i - 1].dueDate)) {
    return { ok: false, error: 'datesOrder' };
  }
  const changed = v.payments
    .map((p) => ({ ...p, amount: Math.round(p.amount * 100) / 100 }))
    .filter((p) => {
      const current = plan.payments.find((c) => c.id === p.id);
      return !current || current.amount !== p.amount || current.dueDate !== p.dueDate;
    });
  return {
    ok: true,
    input: {
      ...(name !== plan.name ? { name: name.slice(0, INSTALLMENT_NAME_MAX) } : {}),
      ...(v.categoryId !== undefined ? { categoryId: v.categoryId } : {}),
      ...(changed.length ? { payments: changed } : {}),
    },
  };
}

/** The plan total the server will store after an edit: paid payments plus the edited pending ones, in cents. */
export function editedTotal(
  plan: Pick<InstallmentPlan, 'payments'>,
  pending: { amount: number }[],
): number {
  const paid = plan.payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Math.round(p.amount * 100), 0);
  return pending.reduce((sum, p) => sum + (Number.isFinite(p.amount) ? Math.round(p.amount * 100) : 0), paid) / 100;
}
