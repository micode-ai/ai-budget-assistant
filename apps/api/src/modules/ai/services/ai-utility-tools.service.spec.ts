import { AiUtilityToolsService } from './ai-utility-tools.service';

describe('AiUtilityToolsService', () => {
  const bill = (n: number) => ({
    sortKey: `2026-0${n}-01`, expenseId: `e${n}`, kind: 'electricity', amount: 100,
    details: { provider: 'Power Co', charges: [{ name: 'Energy' }], chargesComplete: true, currencyCode: 'PLN', totalAmount: 100 },
  });

  it('passes a known kind, drops ids and gives the lines of the latest bills only', async () => {
    const getBills = jest.fn().mockResolvedValue({ bills: [5, 4, 3, 2].map(bill), comparisons: [{ amountChange: 1 }] });
    const svc = new AiUtilityToolsService({ getBills } as never);
    const res = await svc.executeGetUtilityBills({ kind: 'electricity' }, 'a1');
    expect(getBills).toHaveBeenCalledWith('a1', 'electricity');
    const bills = (res.data as { bills: Record<string, unknown>[] }).bills;
    expect(bills.map((b) => 'charges' in b)).toEqual([true, true, true, false]);
    expect(bills[0]).not.toHaveProperty('expenseId');
    expect(bills[3]).toMatchObject({ provider: 'Power Co', amount: 100 });
    await svc.executeGetUtilityBills({ kind: 'steam' }, 'a1');
    expect(getBills).toHaveBeenLastCalledWith('a1', undefined);
  });
});
