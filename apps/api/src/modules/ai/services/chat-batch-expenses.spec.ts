import { applyBatchOverrides, normalizeBatchItems } from './chat-action-lifecycle.service';
import { AiExpenseToolsService } from './ai-expense-tools.service';

const item = (amount: number, description = 'x') => ({ amount, currencyCode: 'EUR', description });

describe('batch expenses helpers', () => {
  it('caps at 10 rows and drops non-positive amounts', () => {
    const data = { items: [...Array.from({ length: 12 }, (_, i) => item(i + 1)), item(0), item(-3)] };
    expect((normalizeBatchItems(data).items as unknown[]).length).toBe(10);
    expect((normalizeBatchItems({ items: [item(0), item(NaN)] }).items as unknown[]).length).toBe(0);
  });

  it('applies skip and amount overrides, ignoring bad ones', () => {
    const out = applyBatchOverrides({ items: [item(12, 'a'), item(4.5, 'b'), item(38, 'c')] }, {
      skipIndexes: [1],
      amountOverrides: { '0': 15, '2': -1 },
    });
    expect(out.items).toEqual([item(15, 'a'), item(38, 'c')]);
  });

  it('skipping every row yields an empty list', () => {
    expect(applyBatchOverrides({ items: [item(1)] }, { skipIndexes: [0] }).items).toEqual([]);
  });
});

describe('AiExpenseToolsService.executeCreateExpenses', () => {
  const make = (create: jest.Mock) => {
    const svc = Object.create(AiExpenseToolsService.prototype) as AiExpenseToolsService;
    (svc as any).expensesService = { create };
    return svc;
  };
  const ok = (id: string) => ({ expense: { id, amount: 1, currencyCode: 'EUR', description: 'd', date: 'x' } });

  it('saves passing rows and reports failures', async () => {
    const create = jest.fn().mockResolvedValueOnce(ok('1')).mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(ok('3'));
    const res = await make(create).executeCreateExpenses({ items: [item(1), item(2), item(3)] }, 'acc', 'u');
    expect(res.success).toBe(true);
    expect(res.data).toMatchObject({ count: 2, failed: 1 });
    expect(create).toHaveBeenCalledTimes(3);
  });

  it('fails when nothing saved', async () => {
    const create = jest.fn().mockRejectedValue(new Error('boom'));
    const res = await make(create).executeCreateExpenses({ items: [item(1)] }, 'acc', 'u');
    expect(res.success).toBe(false);
  });
});
