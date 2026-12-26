import type { InstallmentPayment, InstallmentPlan } from '@budget/shared-types';
import { buildUpdateInput, editedTotal, paymentUndoKind } from '../installmentDisplay';

const payment = (seq: number, over: Partial<InstallmentPayment> = {}): InstallmentPayment => ({
  id: `p${seq}`,
  planId: 'plan',
  seq,
  dueDate: `2027-0${seq}-10`,
  amount: 100,
  status: 'pending',
  paidAt: null,
  expenseId: null,
  ...over,
});

const plan = (status: InstallmentPlan['status'] = 'active') => ({
  name: 'Laptop',
  status,
  payments: [
    payment(1, { status: 'paid', expenseState: 'linked' }),
    payment(2, { status: 'paid', expenseState: 'changed' }),
    payment(3),
    payment(4),
  ],
});

const rows = () => [
  { id: 'p3', amount: 100, dueDate: '2027-03-10' },
  { id: 'p4', amount: 100, dueDate: '2027-04-10' },
];

describe('paymentUndoKind', () => {
  it('offers undo on the latest paid payment only', () => {
    const p = plan();
    expect(p.payments.map((x) => paymentUndoKind(p, x))).toEqual([null, 'undo', null, null]);
  });

  it('offers reopen on any paid payment whose expense is deleted', () => {
    const p = plan();
    expect(paymentUndoKind(p, { ...p.payments[0], expenseState: 'deleted' })).toBe('reopen');
  });

  it('offers nothing on a cancelled plan', () => {
    const p = plan('cancelled');
    expect(paymentUndoKind(p, p.payments[1])).toBeNull();
  });
});

describe('buildUpdateInput', () => {
  it('sends only what differs', () => {
    const next = rows();
    next[1].amount = 130.5;
    expect(buildUpdateInput(plan(), { name: 'Laptop', categoryId: undefined, payments: next })).toEqual({
      ok: true,
      input: { payments: [{ id: 'p4', amount: 130.5, dueDate: '2027-04-10' }] },
    });
    expect(editedTotal(plan(), next)).toBe(430.5);
  });

  it('keeps an explicit "no category"', () => {
    expect(buildUpdateInput(plan(), { name: 'Phone', categoryId: null, payments: rows() })).toEqual({
      ok: true,
      input: { name: 'Phone', categoryId: null },
    });
  });

  it('rejects an empty name, a bad amount and dates out of order', () => {
    const base = { name: 'x', categoryId: undefined };
    expect(buildUpdateInput(plan(), { ...base, name: ' ', payments: rows() })).toEqual({ ok: false, error: 'nameRequired' });
    expect(
      buildUpdateInput(plan(), { ...base, payments: [{ ...rows()[0], amount: NaN }] }),
    ).toEqual({ ok: false, error: 'amountInvalid' });
    expect(
      buildUpdateInput(plan(), { ...base, payments: [rows()[0], { ...rows()[1], dueDate: '2027-01-01' }] }),
    ).toEqual({ ok: false, error: 'datesOrder' });
  });
});

describe('payoff group undo', () => {
  const paidOff = () => ({
    status: 'completed' as const,
    payments: [
      payment(1, { status: 'paid', expenseState: 'linked' }),
      ...[2, 3, 4].map((seq) => payment(seq, { status: 'paid', expenseState: 'linked', payoffId: 'g' })),
    ],
  });

  it('is offered once, on the last row of the group, and blocks undoing earlier payments', () => {
    const p = paidOff();
    expect(p.payments.map((x) => paymentUndoKind(p, x))).toEqual([null, null, null, 'undo']);
  });

  it('offers reopen once when the payoff expense is deleted', () => {
    const p = paidOff();
    const gone = { ...p, payments: p.payments.map((x) => (x.payoffId ? { ...x, expenseState: 'deleted' as const } : x)) };
    expect(gone.payments.map((x) => paymentUndoKind(gone, x))).toEqual([null, null, null, 'reopen']);
  });
});
