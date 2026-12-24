import { AiExpenseToolsService } from './ai-expense-tools.service';

const row = (id: string, amount: number, extra: Record<string, unknown> = {}) => ({
  id,
  amount,
  currencyCode: 'PLN',
  date: '2026-11-10',
  ...extra,
});

const ROWS = [
  row('cash', 10, { paymentMethod: 'cash' }),
  row('visa', 20, { paymentMethod: 'card', paymentCard: 'Visa 1234' }),
  row('other-card', 30, { paymentMethod: 'card', paymentCard: '**** 9999' }),
  row('untagged', 40),
  row('planned', 50, { paymentMethod: 'cash', isPlanned: true }),
  row('receivable', 60, { isSplitReceivable: true }),
];

function run(args: Record<string, unknown>) {
  const findAll = jest.fn().mockResolvedValue({ data: ROWS, pagination: { total: ROWS.length, totalPages: 1 } });
  const svc = new AiExpenseToolsService(
    { findAll } as any,
    undefined as any,
    undefined as any,
    undefined as any,
    undefined as any,
  );
  return svc.executeGetExpenses(args, 'a1').then((res) => ({ data: res.data as any, findAll }));
}

describe('get_expenses with a payment method', () => {
  it('keeps only cash that was actually paid and counts the untagged rows', async () => {
    const { data } = await run({ paymentMethod: 'cash' });
    expect(data.totalsByCurrency).toEqual({ PLN: 10 });
    expect(data.count).toBe(1);
    expect(data.untaggedCount).toBe(1);
    expect(data.startDate).toBe('2000-01-01');
  });

  it('matches one card by its last four digits', async () => {
    const { data } = await run({ paymentCard: '1234' });
    expect(data.paymentMethod).toBe('card');
    expect(data.totalsByCurrency).toEqual({ PLN: 20 });
  });

  it('lists untagged spend for "unspecified"', async () => {
    const { data } = await run({ paymentMethod: 'unspecified' });
    expect(data.totalsByCurrency).toEqual({ PLN: 40 });
  });

  it('leaves a query without a method unchanged', async () => {
    const { data } = await run({ startDate: '2026-11-01' });
    expect(data.count).toBe(ROWS.length);
    expect(data.untaggedCount).toBeUndefined();
  });
});
