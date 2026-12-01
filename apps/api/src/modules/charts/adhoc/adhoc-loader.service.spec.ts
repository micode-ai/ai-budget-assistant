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

const base = {
  accountId: 'acc1',
  currency: 'PLN',
  from: '2026-11-01',
  to: '2026-11-30',
  groupBy: 'category' as const,
};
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

  describe('groupBy item: receipt lines', () => {
    const remont: ResolvedSubject = {
      kind: 'category',
      ids: ['remont'],
      name: 'Ремонт',
      alternatives: [],
    };
    const splitReceipt = (over: Record<string, unknown> = {}) =>
      expense('e1', {
        amount: 800,
        categoryId: 'home',
        description: 'Castorama',
        categorySplits: [
          { categoryId: 'remont', amount: 300 },
          { categoryId: 'food', amount: 500 },
        ],
        items: [
          { id: 'i1', description: 'FARBA BIALA 10L', canonicalName: ' Farba ', totalPrice: 600 },
          { id: 'i2', description: 'Pędzel', canonicalName: '  ', totalPrice: 200 },
        ],
        ...over,
      });

    it('category subject: an 800 receipt with 300 in the subject -> lines scaled by 300/800 summing to 300', async () => {
      const { prisma, svc } = setup({ expenses: [splitReceipt()] });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      expect(prisma.expense.findMany.mock.calls[0][0].select.items).toEqual({
        where: { isDeleted: false },
        select: { description: true, canonicalName: true, totalPrice: true, categoryId: true },
      });
      expect(r.units).toHaveLength(1);
      expect(r.units[0].amount).toBe(300);
      expect(r.units[0].lines).toEqual([
        { label: 'Farba', amount: 225 },
        { label: 'Pędzel', amount: 75 },
      ]);
      const sum = r.units[0].lines!.reduce((s, l) => s + l.amount, 0);
      expect(sum).toBe(300);
    });

    it('lines with their own categories: only the in-subject lines, scaled to the share', async () => {
      const { svc } = setup({
        expenses: [
          splitReceipt({
            amount: 350,
            categorySplits: [
              { categoryId: 'remont', amount: 300 },
              { categoryId: 'food', amount: 50 },
            ],
            items: [
              {
                id: 'i1',
                description: 'Farba',
                canonicalName: null,
                totalPrice: 300,
                categoryId: 'remont',
              },
              {
                id: 'i2',
                description: 'Mleko',
                canonicalName: null,
                totalPrice: 50,
                categoryId: 'food',
              },
            ],
          }),
        ],
      });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      expect(r.units[0].amount).toBe(300);
      expect(r.units[0].lines).toEqual([{ label: 'Farba', amount: 300 }]);
    });

    it('a line without a category -> proportional scaling of every line', async () => {
      const { svc } = setup({
        expenses: [
          splitReceipt({
            items: [
              {
                id: 'i1',
                description: 'Farba',
                canonicalName: null,
                totalPrice: 600,
                categoryId: 'remont',
              },
              {
                id: 'i2',
                description: 'Pędzel',
                canonicalName: null,
                totalPrice: 200,
                categoryId: null,
              },
            ],
          }),
        ],
      });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      expect(r.units[0].lines).toEqual([
        { label: 'Farba', amount: 225 },
        { label: 'Pędzel', amount: 75 },
      ]);
    });

    it('categorised lines with nothing in the subject (sum 0) -> proportional fallback', async () => {
      const { svc } = setup({
        expenses: [
          splitReceipt({
            items: [
              {
                id: 'i1',
                description: 'Farba',
                canonicalName: null,
                totalPrice: 600,
                categoryId: 'food',
              },
              {
                id: 'i2',
                description: 'Pędzel',
                canonicalName: null,
                totalPrice: 200,
                categoryId: 'food',
              },
            ],
          }),
        ],
      });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      expect(r.units[0].lines).toEqual([
        { label: 'Farba', amount: 225 },
        { label: 'Pędzel', amount: 75 },
      ]);
    });

    it('a zero-amount expense scales its lines to 0 (no division by zero)', async () => {
      const { svc } = setup({
        expenses: [
          expense('e1', {
            amount: 0,
            categoryId: 'remont',
            items: [
              {
                id: 'i1',
                description: 'Gratis',
                canonicalName: null,
                totalPrice: 10,
                categoryId: null,
              },
            ],
          }),
        ],
      });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      expect(r.units[0].lines).toEqual([{ label: 'Gratis', amount: 0 }]);
    });

    it('lines are converted with the expense rate, then scaled', async () => {
      const { svc } = setup({
        expenses: [
          splitReceipt({
            currencyCode: 'EUR',
            amount: 200,
            categorySplits: [
              { categoryId: 'remont', amount: 75 },
              { categoryId: 'food', amount: 125 },
            ],
            items: [
              { id: 'i1', description: 'Farba', canonicalName: null, totalPrice: 150 },
              { id: 'i2', description: 'Pędzel', canonicalName: null, totalPrice: 50 },
            ],
          }),
        ],
      });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      // EUR rate 0.25 -> 4 PLN per EUR: 200 EUR = 800 PLN, 75 EUR = 300 PLN in the subject.
      expect(r.units[0].amount).toBe(300);
      expect(r.units[0].lines).toEqual([
        { label: 'Farba', amount: 225 },
        { label: 'Pędzel', amount: 75 },
      ]);
    });

    it('project subject: lines scaled so they add up to what was paid (90 receipt, lines 100)', async () => {
      const { svc } = setup({
        expenses: [
          expense('e1', {
            amount: 90,
            items: [
              { id: 'i1', description: 'Mleko', canonicalName: null, totalPrice: 60 },
              { id: 'i2', description: 'Ser', canonicalName: null, totalPrice: 40 },
            ],
          }),
        ],
      });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: project });
      expect(r.units[0].lines).toEqual([
        { label: 'Mleko', amount: 54 },
        { label: 'Ser', amount: 36 },
      ]);
    });

    const overReceipt = (over: Record<string, unknown> = {}) =>
      splitReceipt({
        items: [
          { id: 'i1', description: 'Farba', canonicalName: null, totalPrice: 600 },
          { id: 'i2', description: 'Pędzel', canonicalName: null, totalPrice: 250 },
        ],
        ...over,
      });
    const sumOf = (lines: { amount: number }[] | undefined) =>
      Math.round(lines!.reduce((s, l) => s + l.amount, 0) * 100) / 100;

    it('category subject: an 800 receipt whose lines sum to 850, share 300 -> lines sum to 300', async () => {
      const { svc } = setup({ expenses: [overReceipt()] });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      expect(r.units[0].amount).toBe(300);
      expect(sumOf(r.units[0].lines)).toBe(300);
    });

    it('no subject: an 800 receipt whose lines sum to 850 -> lines sum to 800 (what was paid)', async () => {
      const { svc } = setup({ expenses: [overReceipt()] });
      const r = await svc.load({
        ...base,
        groupBy: 'item',
        measure: 'expense',
        subject: { kind: 'none' },
      });
      expect(r.units[0].amount).toBe(800);
      expect(sumOf(r.units[0].lines)).toBe(800);
    });

    it('no subject, lines summing to 0 or less -> lines kept as they are', async () => {
      const { svc } = setup({
        expenses: [
          expense('e1', {
            amount: 50,
            items: [
              { id: 'i1', description: 'Zwrot', canonicalName: null, totalPrice: -10 },
              { id: 'i2', description: 'Kaucja', canonicalName: null, totalPrice: 5 },
            ],
          }),
        ],
      });
      const r = await svc.load({
        ...base,
        groupBy: 'item',
        measure: 'expense',
        subject: { kind: 'none' },
      });
      expect(r.units[0].lines).toEqual([
        { label: 'Zwrot', amount: -10 },
        { label: 'Kaucja', amount: 5 },
      ]);
    });

    it('categorised lines whose in-subject lines sum negative -> proportional fallback', async () => {
      const { svc } = setup({
        expenses: [
          splitReceipt({
            items: [
              {
                id: 'i1',
                description: 'Rabat',
                canonicalName: null,
                totalPrice: -40,
                categoryId: 'remont',
              },
              {
                id: 'i2',
                description: 'Farba',
                canonicalName: null,
                totalPrice: 600,
                categoryId: 'food',
              },
              {
                id: 'i3',
                description: 'Pędzel',
                canonicalName: null,
                totalPrice: 240,
                categoryId: 'food',
              },
            ],
          }),
        ],
      });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      // Kept lines sum -40 -> not drawn as the share; every line scaled by 300/800.
      expect(r.units[0].lines).toEqual([
        { label: 'Rabat', amount: -15 },
        { label: 'Farba', amount: 225 },
        { label: 'Pędzel', amount: 90 },
      ]);
      expect(sumOf(r.units[0].lines)).toBe(300);
    });

    it('an expense without lines -> one line labelled by description, else merchant, else null', async () => {
      const { svc } = setup({
        expenses: [
          expense('e1', { description: 'Taxi', merchant: 'Bolt' }),
          expense('e2', { description: '  ', merchant: 'Bolt' }),
          expense('e3', { description: null, merchant: null }),
        ],
      });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: project });
      expect(r.units.map((u) => u.lines)).toEqual([
        [{ label: 'Taxi', amount: 100 }],
        [{ label: 'Bolt', amount: 100 }],
        [{ label: null, amount: 100 }],
      ]);
    });

    it('category subject without lines: the one line is the in-subject share', async () => {
      const { svc } = setup({ expenses: [splitReceipt({ items: [] })] });
      const r = await svc.load({ ...base, groupBy: 'item', measure: 'expense', subject: remont });
      expect(r.units[0].lines).toEqual([{ label: 'Castorama', amount: 300 }]);
    });

    it('text subject: a matched line is its own single line', async () => {
      const receipt = expense('r1', {
        amount: 150,
        description: 'Zakupy',
        items: [
          { id: 'i1', description: 'Piwo Żywiec', canonicalName: 'Piwo', totalPrice: 49.9 },
          { id: 'i2', description: 'Chleb', canonicalName: null, totalPrice: 100.1 },
        ],
      });
      const { svc } = setup({
        expenses: [receipt, expense('e2', { description: 'Piwo w barze' })],
        matched: ['i1', 'e2'],
      });
      const r = await svc.load({
        ...base,
        groupBy: 'item',
        measure: 'expense',
        subject: { kind: 'text', text: 'пиво', name: 'пиво' },
      });
      expect(r.units.map((u) => u.lines)).toEqual([
        [{ label: 'Piwo', amount: 49.9 }],
        [{ label: 'Piwo w barze', amount: 100 }],
      ]);
    });
  });

  describe('groupBy member: payers', () => {
    it('expense payerId = paidByUserId ?? userId; refund original likewise', async () => {
      const { prisma, svc } = setup({
        expenses: [
          expense('e1', { userId: 'u1', paidByUserId: 'u2' }),
          expense('e2', { userId: 'u1', paidByUserId: null }),
        ],
        refunds: [
          {
            amount: 30,
            currencyCode: 'PLN',
            date: d('2026-11-12'),
            refundOfExpense: {
              id: 'old',
              amount: 100,
              userId: 'u3',
              paidByUserId: 'u4',
              categoryId: 'food',
              categorySplits: [],
            },
          },
          {
            amount: 20,
            currencyCode: 'PLN',
            date: d('2026-11-13'),
            refundOfExpense: {
              id: 'old2',
              amount: 100,
              userId: 'u3',
              paidByUserId: null,
              categoryId: 'food',
              categorySplits: [],
            },
          },
        ],
      });
      const r = await svc.load({
        ...base,
        groupBy: 'member',
        measure: 'expense',
        subject: { kind: 'none' },
      });
      const select = prisma.expense.findMany.mock.calls[0][0].select;
      expect(select).toMatchObject({ userId: true, paidByUserId: true });
      expect(select.items).toBeUndefined();
      expect(r.units.map((u) => u.payerId)).toEqual(['u2', 'u1']);
      expect(r.refunds.map((f) => f.refundOfExpense?.userId)).toEqual(['u4', 'u3']);
    });

    it('a category subject keeps the refund original payer through the share rewrite', async () => {
      const { svc } = setup({
        refunds: [
          {
            amount: 30,
            currencyCode: 'PLN',
            date: d('2026-11-12'),
            refundOfExpense: {
              id: 'old',
              amount: 100,
              userId: 'u3',
              paidByUserId: 'u4',
              categoryId: 'remont',
              categorySplits: [],
            },
          },
        ],
      });
      const r = await svc.load({
        ...base,
        groupBy: 'member',
        measure: 'expense',
        subject: { kind: 'category', ids: ['remont'], name: 'Ремонт', alternatives: [] },
      });
      expect(r.refunds[0].refundOfExpense?.userId).toBe('u4');
    });

    it('text subject carries the payer', async () => {
      const { prisma, svc } = setup({
        expenses: [expense('e1', { userId: 'u1', paidByUserId: 'u2' })],
        matched: ['e1'],
      });
      const r = await svc.load({
        ...base,
        groupBy: 'member',
        measure: 'expense',
        subject: { kind: 'text', text: 'x', name: 'x' },
      });
      expect(prisma.expense.findMany.mock.calls[0][0].select).toMatchObject({
        userId: true,
        paidByUserId: true,
      });
      expect(r.units[0].payerId).toBe('u2');
    });

    it('income payerId = userId (plain and text subject)', async () => {
      const incomes = [
        {
          id: 'in1',
          amount: 1000,
          currencyCode: 'PLN',
          date: d('2026-11-05'),
          categoryId: 'salary',
          description: 'Salary',
          userId: 'u7',
        },
      ];
      const a = setup({ incomes });
      const r = await a.svc.load({
        ...base,
        groupBy: 'member',
        measure: 'income',
        subject: { kind: 'none' },
      });
      expect(a.prisma.income.findMany.mock.calls[0][0].select.userId).toBe(true);
      expect(r.units[0].payerId).toBe('u7');

      const b = setup({ incomes, matched: ['in1'] });
      const t = await b.svc.load({
        ...base,
        groupBy: 'member',
        measure: 'income',
        subject: { kind: 'text', text: 'x', name: 'x' },
      });
      expect(t.units[0].payerId).toBe('u7');
    });
  });

  it.each(['category', 'subcategory', 'merchant', 'weekday', 'day', 'week', 'month'] as const)(
    'groupBy %s selects no items or payer columns and carries no lines/payerId',
    async (groupBy) => {
      const { prisma, svc } = setup({
        expenses: [
          expense('e1', {
            userId: 'u1',
            items: [{ id: 'i1', description: 'x', canonicalName: null, totalPrice: 100 }],
          }),
        ],
        incomes: [
          {
            id: 'in1',
            amount: 10,
            currencyCode: 'PLN',
            date: d('2026-11-05'),
            categoryId: null,
            userId: 'u1',
          },
        ],
      });
      const e = await svc.load({ ...base, groupBy, measure: 'expense', subject: project });
      const select = prisma.expense.findMany.mock.calls[0][0].select;
      expect(select.items).toBeUndefined();
      expect(select.userId).toBeUndefined();
      expect(select.paidByUserId).toBeUndefined();
      expect(e.units[0]).not.toHaveProperty('lines');
      expect(e.units[0]).not.toHaveProperty('payerId');

      const i = await svc.load({ ...base, groupBy, measure: 'income', subject: project });
      const incomeSelect = prisma.income.findMany.mock.calls.at(-1)![0].select;
      expect(incomeSelect.userId).toBeUndefined();
      expect(i.units[0]).not.toHaveProperty('payerId');
    }
  );

  it('text subject with a non-member grouping selects no payer columns', async () => {
    const { prisma, svc } = setup();
    await svc.load({
      ...base,
      measure: 'expense',
      subject: { kind: 'text', text: 'x', name: 'x' },
    });
    const select = prisma.expense.findMany.mock.calls[0][0].select;
    expect(select.userId).toBeUndefined();
    expect(select.paidByUserId).toBeUndefined();
  });
});
