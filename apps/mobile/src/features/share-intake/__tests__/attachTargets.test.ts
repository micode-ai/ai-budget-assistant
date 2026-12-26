import type { Expense, Income } from '@budget/shared-types';
import { buildAttachTargets, filterAttachTargets, planAttach } from '../attachTargets';

const expense = (over: Partial<Expense>): Expense =>
  ({ id: 'e1', accountId: 'a', userId: 'me', amount: 10, currencyCode: 'PLN', date: new Date(2026, 11, 1), isDeleted: false, ...over }) as Expense;
const income = (over: Partial<Income>): Income =>
  ({ id: 'i1', accountId: 'a', userId: 'me', amount: 500, currencyCode: 'PLN', date: new Date(2026, 11, 2), isDeleted: false, ...over }) as Income;

const build = (expenses: Expense[], incomes: Income[] = []) =>
  buildAttachTargets({ expenses, incomes, viewerId: 'me', accountId: 'a' });

describe('buildAttachTargets', () => {
  it('mixes expenses and incomes, newest first', () => {
    expect(build([expense({ merchant: 'Orlen' })], [income({})]).map((t) => t.kind)).toEqual(['income', 'expense']);
  });

  it('leaves out deleted rows, other accounts, hidden private rows and others’ incomes', () => {
    const out = build(
      [
        expense({ id: 'del', isDeleted: true }),
        expense({ id: 'other', accountId: 'b' }),
        expense({ id: 'private', isPrivate: true, userId: 'them' }),
        expense({ id: 'mine', isPrivate: true }),
      ],
      [income({ userId: 'them' })],
    );
    expect(out.map((t) => t.id)).toEqual(['mine']);
  });
});

describe('filterAttachTargets', () => {
  const targets = build([
    expense({ id: 'x', merchant: 'Orlen', amount: 123.4 }),
    expense({ id: 'y', description: 'Rent', amount: 2000 }),
  ]);

  it('matches title and amount, with a decimal comma', () => {
    expect(filterAttachTargets(targets, 'orl').map((t) => t.id)).toEqual(['x']);
    expect(filterAttachTargets(targets, '123,4').map((t) => t.id)).toEqual(['x']);
    expect(filterAttachTargets(targets, '2 000').map((t) => t.id)).toEqual(['y']);
    expect(filterAttachTargets(targets, 'zzz')).toEqual([]);
  });

  it('caps the list after filtering, so an old row is still found', () => {
    expect(filterAttachTargets(targets, '', 1)).toHaveLength(1);
    expect(filterAttachTargets(targets, 'rent', 1).map((t) => t.id)).toEqual(['y']);
  });
});

describe('planAttach', () => {
  it('fits files into the free slots', () => {
    expect(planAttach(2, 0)).toEqual({ attach: 2, skipped: 0 });
    expect(planAttach(5, 1)).toEqual({ attach: 2, skipped: 3 });
    expect(planAttach(1, 3)).toEqual({ attach: 0, skipped: 1 });
  });
});
