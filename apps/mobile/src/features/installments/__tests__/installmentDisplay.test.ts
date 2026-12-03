import type { InstallmentPayment, InstallmentPlan } from '@budget/shared-types';
import {
  buildCreateInput,
  committedRange,
  formatPlanDate,
  isPaymentOverdue,
  nextPendingPayment,
  paidCount,
  paidRatio,
  previewPayments,
  sortPlans,
  splitActive,
  type InstallmentFormValues,
} from '../installmentDisplay';

function pay(seq: number, status: InstallmentPayment['status'], dueDate: string): InstallmentPayment {
  return { id: `p${seq}`, planId: 'x', seq, dueDate, amount: 100, status, paidAt: null, expenseId: null };
}

function plan(over: Partial<InstallmentPlan> = {}): InstallmentPlan {
  return {
    id: 'x',
    accountId: 'a',
    name: 'Laptop',
    totalAmount: 300,
    currencyCode: 'PLN',
    paymentCount: 3,
    intervalUnit: 'month',
    intervalCount: 1,
    firstDueDate: '2026-12-10',
    categoryId: null,
    status: 'active',
    remainingAmount: 200,
    nextDueDate: '2027-01-10',
    payments: [pay(2, 'pending', '2027-01-10'), pay(1, 'paid', '2026-12-10'), pay(3, 'pending', '2027-02-10')],
    ...over,
  };
}

describe('installmentDisplay', () => {
  it('counts paid payments and picks the lowest pending one regardless of order', () => {
    const p = plan();
    expect(paidCount(p)).toBe(1);
    expect(nextPendingPayment(p)?.seq).toBe(2);
    expect(paidRatio(p)).toBeCloseTo(1 / 3);
    expect(nextPendingPayment(plan({ payments: [pay(1, 'paid', '2026-12-10')] }))).toBeNull();
  });

  it('a skipped payment is neither paid nor next', () => {
    const p = plan({ status: 'cancelled', payments: [pay(1, 'paid', 'a'), pay(2, 'skipped', 'b')] });
    expect(paidCount(p)).toBe(1);
    expect(nextPendingPayment(p)).toBeNull();
  });

  it('overdue is a pending payment due before today, compared as calendar days', () => {
    expect(isPaymentOverdue(pay(1, 'pending', '2026-12-02'), '2026-12-03')).toBe(true);
    expect(isPaymentOverdue(pay(1, 'pending', '2026-12-03'), '2026-12-03')).toBe(false);
    expect(isPaymentOverdue(pay(1, 'paid', '2026-12-01'), '2026-12-03')).toBe(false);
  });

  it('sorts active plans by next due date, then completed, then cancelled', () => {
    const a = plan({ id: 'a', nextDueDate: '2027-03-01' });
    const b = plan({ id: 'b', nextDueDate: '2027-01-01' });
    const c = plan({ id: 'c', status: 'cancelled', nextDueDate: null });
    const d = plan({ id: 'd', status: 'completed', nextDueDate: null });
    const input = [a, c, b, d];
    expect(sortPlans(input).map((p) => p.id)).toEqual(['b', 'a', 'd', 'c']);
    expect(input.map((p) => p.id)).toEqual(['a', 'c', 'b', 'd']);
    const { active, finished } = splitActive(input);
    expect(active.map((p) => p.id)).toEqual(['b', 'a']);
    expect(finished.map((p) => p.id)).toEqual(['d', 'c']);
  });

  it('formats a date-only value on its own calendar day, never shifted through UTC', () => {
    expect(formatPlanDate('2026-12-01', 'en-GB')).toMatch(/^1 Dec/);
    expect(formatPlanDate('2027-01-31', 'en-GB')).toMatch(/^31 Jan/);
    expect(formatPlanDate('garbage', 'en-GB')).toBe('garbage');
    expect(formatPlanDate(null, 'en-GB')).toBe('');
  });

  it('committed range covers today through 30 days ahead, as local days', () => {
    expect(committedRange(new Date(2026, 11, 20, 23, 30))).toEqual({ from: '2026-12-20', to: '2027-01-19' });
  });

  it('previews the server split: cents, last payment takes the remainder', () => {
    expect(previewPayments(100, 3)).toEqual({ regular: 33.33, last: 33.34 });
    expect(previewPayments(300, 3)).toEqual({ regular: 100, last: 100 });
    expect(previewPayments(0.02, 5)).toBeNull();
    expect(previewPayments(NaN, 3)).toBeNull();
  });

  describe('buildCreateInput', () => {
    const base: InstallmentFormValues = {
      name: '  Laptop ',
      totalAmount: 1200.005,
      currencyCode: 'PLN',
      paymentCount: '10',
      intervalUnit: 'month',
      intervalCount: '',
      firstDueDate: new Date(2027, 0, 31, 0, 30),
      categoryId: null,
    };

    it('builds the request body with a local date-only first due date', () => {
      const r = buildCreateInput(base);
      expect(r).toEqual({
        ok: true,
        input: {
          name: 'Laptop',
          totalAmount: 1200.01,
          currencyCode: 'PLN',
          paymentCount: 10,
          intervalUnit: 'month',
          intervalCount: 1,
          firstDueDate: '2027-01-31',
        },
      });
    });

    it('passes a category id through when one is picked', () => {
      const r = buildCreateInput({ ...base, categoryId: 'default-exp-shopping' });
      expect(r.ok && r.input.categoryId).toBe('default-exp-shopping');
    });

    it.each([
      [{ name: '   ' }, 'nameRequired'],
      [{ totalAmount: NaN }, 'amountInvalid'],
      [{ totalAmount: 0 }, 'amountInvalid'],
      [{ paymentCount: '1' }, 'countInvalid'],
      [{ paymentCount: '121' }, 'countInvalid'],
      [{ paymentCount: '2.5' }, 'countInvalid'],
      [{ intervalCount: '13' }, 'intervalInvalid'],
      [{ intervalCount: '0' }, 'intervalInvalid'],
      [{ totalAmount: 0.05, paymentCount: '10' }, 'amountTooSmall'],
    ] as const)('rejects %p with %s', (over, error) => {
      expect(buildCreateInput({ ...base, ...over })).toEqual({ ok: false, error });
    });
  });
});
