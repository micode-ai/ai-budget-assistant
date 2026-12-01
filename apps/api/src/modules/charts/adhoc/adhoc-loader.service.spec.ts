import { AdhocLoaderService } from './adhoc-loader.service';
import { ADHOC_ROW_CAP, ADHOC_UNIT_CAP } from './adhoc-chart.types';
import { EXCLUDE_REFUND_INCOME } from '../../../common/utils/refund-netting';
import type { ResolvedSubject } from './adhoc-chart.types';

const d = (k: string) => new Date(`${k}T00:00:00.000Z`);

const expense = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  amount: 100,
  currencyCode: 'PLN',
  date: d('2026-11-10'),
  categoryId: 'food',
  merchant: null,
  description: null,
  category: { name: 'Food' },
  categorySplits: [],
  items: [],
  ...over,
});

function setup(
  opts: { expenses?: any[]; refunds?: any[]; incomes?: any[]; matched?: string[] } = {}
) {
  const prisma = {
    expense: { findMany: jest.fn().mockResolvedValue(opts.expenses ?? []) },
    income: {
      findMany: jest.fn().mockImplementation((args: any) =>
        // loadRefundsInRange asks for refundOfExpenseId != null; the income path does not.
        Promise.resolve(args.where.refundOfExpenseId ? (opts.refunds ?? []) : (opts.incomes ?? []))
      ),
    },
  };
  const rates = { getRates: jest.fn().mockResolvedValue({ rates: { PLN: 1, EUR: 0.25 } }) };
  const filter = { filter: jest.fn().mockResolvedValue(new Set(opts.matched ?? [])) };
  const svc = new AdhocLoaderService(prisma as any, rates as any, filter as any);
  return { prisma, filter, svc };
}

const base = { accountId: 'acc1', currency: 'PLN', from: '2026-11-01', to: '2026-11-30' };
const project: ResolvedSubject = { kind: 'project', id: 'p1', name: 'Ремонт', alternatives: [] };

describe('AdhocLoaderService', () => {
  it('project subject: filters by the project link inside the account, spend rules applied', async () => {
    const { prisma, svc } = setup({ expenses: [expense('e1')] });
    const r = await svc.load({ ...base, measure: 'expense', subject: project });
    const args = prisma.expense.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      accountId: 'acc1',
      isDeleted: false,
      isPlanned: false,
      isSplitReceivable: false,
      projectExpenses: { some: { projectId: 'p1', isDeleted: false } },
    });
    expect(args.where.isDebt).toBeUndefined();
    expect(args.orderBy).toEqual({ date: 'desc' });
    expect(args.take).toBe(5001);
    expect(r.units).toHaveLength(1);
    expect(r.earliest).toBe('2026-11-10');
    expect(r.matchedCount).toBeNull();
  });

  it('tag and merchant subjects add their own filter', async () => {
    const { prisma, svc } = setup();
    await svc.load({
      ...base,
      measure: 'expense',
      subject: { kind: 'tag', id: 't1', name: 'x', alternatives: [] },
    });
    expect(prisma.expense.findMany.mock.calls[0][0].where.expenseTags).toEqual({
      some: { tagId: 't1', isDeleted: false },
    });
    await svc.load({
      ...base,
      measure: 'expense',
      subject: {
        kind: 'merchant',
        keys: ['obi'],
        spellings: ['OBI ', 'obi'],
        name: 'OBI',
        alternatives: [],
      },
    });
    expect(prisma.expense.findMany.mock.calls[1][0].where.merchant).toEqual({
      in: ['OBI ', 'obi'],
    });
  });

  it('5001 rows -> 5000 kept and truncated', async () => {
    const rows = Array.from({ length: ADHOC_ROW_CAP + 1 }, (_, i) => expense(`e${i}`));
    const { svc } = setup({ expenses: rows });
    const r = await svc.load({ ...base, measure: 'expense', subject: project });
    expect(r.units).toHaveLength(5000);
    expect(r.truncated).toBe(true);
    expect(r.truncatedLimit).toBe(ADHOC_ROW_CAP);
  });

  it('under the cap -> not truncated, truncatedLimit null', async () => {
    const { svc } = setup({ expenses: [expense('e1')] });
    const r = await svc.load({ ...base, measure: 'expense', subject: project });
    expect(r.truncated).toBe(false);
    expect(r.truncatedLimit).toBeNull();
  });

  it('text subject: truncatedLimit is the cap that actually bound the read', async () => {
    // 1 200 plain expenses: under the unit cap, under the row cap -> nothing hit.
    const few = Array.from({ length: 1200 }, (_, i) => expense(`e${i}`));
    const a = await setup({ expenses: few }).svc.load({
      ...base,
      measure: 'expense',
      subject: { kind: 'text', text: 'x', name: 'x' },
    });
    expect(a.truncatedLimit).toBeNull();

    // 5 001 plain expenses: both caps hit; the unit cap (1 500) is the one that bounds the read.
    const many = Array.from({ length: ADHOC_ROW_CAP + 1 }, (_, i) => expense(`e${i}`));
    const b = await setup({ expenses: many }).svc.load({
      ...base,
      measure: 'expense',
      subject: { kind: 'text', text: 'x', name: 'x' },
    });
    expect(b.truncated).toBe(true);
    expect(b.truncatedLimit).toBe(ADHOC_UNIT_CAP);
  });

  it('income text subject: 1 501 incomes hit only the unit cap', async () => {
    const incomes = Array.from({ length: ADHOC_UNIT_CAP + 1 }, (_, i) => ({
      id: `i${i}`,
      amount: 10,
      currencyCode: 'PLN',
      date: d('2026-11-10'),
      categoryId: null,
      description: 'x',
    }));
    const r = await setup({ incomes }).svc.load({
      ...base,
      measure: 'income',
      subject: { kind: 'text', text: 'x', name: 'x' },
    });
    expect(r.truncatedLimit).toBe(ADHOC_UNIT_CAP);
  });

  it('a refund of an expense outside the project is dropped; one inside is kept', async () => {
    const refund = (origId: string) => ({
      amount: 30,
      currencyCode: 'PLN',
      date: d('2026-11-12'),
      refundOfExpense: { id: origId, amount: 100, categoryId: 'food', categorySplits: [] },
    });
    const { svc } = setup({
      expenses: [expense('e1')],
      refunds: [refund('e1'), refund('elsewhere')],
    });
    const r = await svc.load({ ...base, measure: 'expense', subject: project });
    expect(r.refunds).toHaveLength(1);
    expect(r.refunds[0].refundOfExpense?.id).toBe('e1');
  });

  it('category subject keeps only the split share in the subject (800 with 300 in Ремонт -> 300)', async () => {
    const { prisma, svc } = setup({
      expenses: [
        expense('e1', {
          amount: 800,
          categoryId: 'home',
          categorySplits: [
            { categoryId: 'remont', amount: 300 },
            { categoryId: 'food', amount: 500 },
          ],
        }),
      ],
    });
    const r = await svc.load({
      ...base,
      measure: 'expense',
      subject: { kind: 'category', ids: ['remont'], name: 'Ремонт', alternatives: [] },
    });
    expect(prisma.expense.findMany.mock.calls[0][0].where.OR).toBeDefined();
    expect(r.units).toHaveLength(1);
    expect(r.units[0].amount).toBe(300);
    expect(r.units[0].parts).toEqual([{ categoryId: 'remont', amount: 300 }]);
  });

  it('category subject nets a refund this month of a last-month Ремонт purchase', async () => {
    const { svc } = setup({
      expenses: [expense('e1', { categoryId: 'remont', amount: 500 })],
      refunds: [
        {
          amount: 120,
          currencyCode: 'PLN',
          date: d('2026-11-12'),
          // The original is dated in October: not a loaded row.
          refundOfExpense: { id: 'oct1', amount: 400, categoryId: 'remont', categorySplits: [] },
        },
        {
          amount: 50,
          currencyCode: 'PLN',
          date: d('2026-11-13'),
          refundOfExpense: { id: 'oct2', amount: 50, categoryId: 'food', categorySplits: [] },
        },
      ],
    });
    const r = await svc.load({
      ...base,
      measure: 'expense',
      subject: { kind: 'category', ids: ['remont'], name: 'Ремонт', alternatives: [] },
    });
    expect(r.refunds).toHaveLength(1);
    expect(r.refunds[0].amount).toBe(120);
    expect(r.refunds[0].refundOfExpense?.id).toBe('oct1');
  });

  it('merchant subject loads no refunds', async () => {
    const { prisma, svc } = setup({ expenses: [expense('e1', { merchant: 'OBI' })] });
    const r = await svc.load({
      ...base,
      measure: 'expense',
      subject: {
        kind: 'merchant',
        keys: ['obi'],
        spellings: ['OBI'],
        name: 'OBI',
        alternatives: [],
      },
    });
    expect(prisma.income.findMany).not.toHaveBeenCalled();
    expect(r.refunds).toEqual([]);
  });

  it('unknown FX rate drops the row and flags fxApproximate', async () => {
    const { svc } = setup({ expenses: [expense('e1'), expense('e2', { currencyCode: 'XYZ' })] });
    const r = await svc.load({ ...base, measure: 'expense', subject: project });
    expect(r.units.map((u) => u.expenseId)).toEqual(['e1']);
    expect(r.fxApproximate).toBe(true);
  });

  it('text path: only this account’s units reach the filter, matched lines kept, matchedCount set', async () => {
    const receipt = expense('r1', {
      amount: 150,
      merchant: 'Biedronka',
      items: [
        { id: 'i1', description: 'Piwo Żywiec', canonicalName: null, totalPrice: 49.9 },
        { id: 'i2', description: 'Chleb', canonicalName: null, totalPrice: 100.1 },
      ],
    });
    const { prisma, filter, svc } = setup({ expenses: [receipt, expense('e2')], matched: ['i1'] });
    const r = await svc.load({
      ...base,
      measure: 'expense',
      subject: { kind: 'text', text: 'пиво', name: 'пиво' },
    });
    expect(prisma.expense.findMany.mock.calls[0][0].where.accountId).toBe('acc1');
    const [units, keyword] = filter.filter.mock.calls[0];
    expect(keyword).toBe('пиво');
    expect(units.map((u: any) => u.id)).toEqual(['i1', 'i2', 'e2']);
    expect(r.units).toEqual([
      expect.objectContaining({
        expenseId: 'r1',
        amount: 49.9,
        categoryId: 'food',
        parts: [{ categoryId: 'food', amount: 49.9 }],
      }),
    ]);
    expect(r.matchedCount).toBe(1);
    expect(r.refunds).toEqual([]);
    expect(prisma.income.findMany).not.toHaveBeenCalled();
  });

  it('income path uses EXCLUDE_REFUND_INCOME and the project link', async () => {
    const { prisma, svc } = setup({
      incomes: [
        {
          id: 'in1',
          amount: 1000,
          currencyCode: 'PLN',
          date: d('2026-11-05'),
          categoryId: 'salary',
        },
      ],
    });
    const r = await svc.load({ ...base, measure: 'income', subject: project });
    const where = prisma.income.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      accountId: 'acc1',
      isDeleted: false,
      isSplitReceivable: false,
      ...EXCLUDE_REFUND_INCOME,
      projectIncomes: { some: { projectId: 'p1', isDeleted: false } },
    });
    expect(r.measure).toBe('income');
    expect(r.units[0]).toMatchObject({ expenseId: 'in1', amount: 1000, merchant: null });
    expect(r.refunds).toEqual([]);
  });

  it('income + merchant subject -> nothing loaded', async () => {
    const { prisma, svc } = setup();
    const r = await svc.load({
      ...base,
      measure: 'income',
      subject: {
        kind: 'merchant',
        keys: ['obi'],
        spellings: ['OBI'],
        name: 'OBI',
        alternatives: [],
      },
    });
    expect(r.units).toEqual([]);
    expect(prisma.income.findMany).not.toHaveBeenCalled();
  });

  it('income text subject searches income descriptions', async () => {
    const { filter, svc } = setup({
      incomes: [
        {
          id: 'in1',
          amount: 500,
          currencyCode: 'PLN',
          date: d('2026-11-05'),
          categoryId: null,
          description: 'Freelance logo',
        },
        {
          id: 'in2',
          amount: 900,
          currencyCode: 'PLN',
          date: d('2026-11-06'),
          categoryId: null,
          description: 'Salary',
        },
      ],
      matched: ['in1'],
    });
    const r = await svc.load({
      ...base,
      measure: 'income',
      subject: { kind: 'text', text: 'freelance', name: 'freelance' },
    });
    expect(filter.filter.mock.calls[0][0].map((u: any) => u.description)).toEqual([
      'Freelance logo',
      'Salary',
    ]);
    expect(r.units.map((u) => u.expenseId)).toEqual(['in1']);
    expect(r.matchedCount).toBe(1);
  });
});
