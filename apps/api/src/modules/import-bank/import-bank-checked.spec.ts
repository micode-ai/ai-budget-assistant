import { ImportBankDedupService } from './import-bank-dedup.service';
import { ImportBankService } from './import-bank.service';

const exp = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  date: new Date('2026-11-03'),
  amount: 5,
  currencyCode: 'PLN',
  isPlanned: false,
  isCleared: false,
  paymentMethod: null,
  ...over,
});

const line = (idx: number) => ({ idx, date: '2026-11-03', amount: 5, currencyCode: 'PLN', kind: 'expense', description: 'coffee' });

async function preview(existing: ReturnType<typeof exp>[], lines: number) {
  const prisma = {
    expense: {
      findMany: jest.fn().mockImplementation(({ where }) => Promise.resolve(where.date ? existing : [])),
    },
    income: { findMany: jest.fn().mockResolvedValue([]) },
    currencyExchange: { findMany: jest.fn().mockResolvedValue([]) },
    accountTransfer: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const service = new ImportBankDedupService(prisma as never);
  const rows = Array.from({ length: lines }, (_, i) => line(i));
  const res = await service.buildPreviewResponse('acc', { id: 'mbank' } as never, rows as never, 0);
  return res.rows!;
}

describe('statement match → matchedExpenseId', () => {
  it('matches one-to-one for repeated amounts', async () => {
    const rows = await preview([exp('a'), exp('b'), exp('c')], 2);
    expect(rows.map((r) => r.matchedExpenseId)).toEqual(['a', 'b']);
  });

  it('lets an already checked entry absorb the line, so a second one is not ticked', async () => {
    const rows = await preview([exp('open'), exp('done', { isCleared: true })], 1);
    expect(rows[0].alreadyImported).toBe(true);
    expect(rows[0].matchedExpenseId).toBeUndefined();
  });

  it('never offers a cash or planned entry, and prefers any other', async () => {
    const only = await preview([exp('cash', { paymentMethod: 'cash' }), exp('plan', { isPlanned: true })], 2);
    expect(only.map((r) => r.matchedExpenseId)).toEqual([undefined, undefined]);
    const mixed = await preview([exp('cash', { paymentMethod: 'cash' }), exp('card', { paymentMethod: 'card' })], 1);
    expect(mixed[0].matchedExpenseId).toBe('card');
  });
});

describe('commit ticking', () => {
  function build() {
    const tx = {
      expense: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
        createMany: jest.fn().mockImplementation(({ data }) => Promise.resolve({ count: data.length })),
      },
    };
    const importBatches = { createBatch: jest.fn().mockResolvedValue('batch-1'), finalizeBatch: jest.fn() };
    const service = new ImportBankService(
      { $transaction: jest.fn((cb) => cb(tx)), category: { findMany: jest.fn().mockResolvedValue([]) } } as never,
      importBatches as never,
      {} as never,
      {} as never,
      { checkExpenseBatch: jest.fn().mockResolvedValue(undefined) } as never,
      { getRulesMap: jest.fn().mockResolvedValue(new Map()) } as never,
      {} as never,
      {} as never,
      {} as never,
      { dropDuplicateRows: jest.fn((_a, rows) => Promise.resolve(rows)) } as never,
      {
        loadForCommit: jest.fn().mockResolvedValue([]),
        applyPairs: jest.fn().mockResolvedValue({ consumedRowIdx: new Set(), created: 0, skipped: 0 }),
      } as never,
    );
    return { service, tx, importBatches };
  }
  const row = { ...line(0), externalRef: 'r1', alreadyImported: false };

  it('ticks confirmed entries and imported rows, scoped to the account', async () => {
    const { service, tx } = build();
    const res = await service.commit('acc', 'u', { rows: [row], markCleared: true, confirmedExpenseIds: ['a', 'a', 'b'] } as never);
    expect(res.checkedExpenses).toBe(2);
    const { where, data } = tx.expense.updateMany.mock.calls[0][0];
    expect(where).toMatchObject({ accountId: 'acc', isDeleted: false, isPlanned: false, isCleared: false, id: { in: ['a', 'b'] } });
    expect(data).toMatchObject({ isCleared: true, syncVersion: { increment: 1 } });
    expect(tx.expense.createMany.mock.calls[0][0].data[0].isCleared).toBe(true);
  });

  it('changes nothing without markCleared', async () => {
    const { service, tx } = build();
    await service.commit('acc', 'u', { rows: [row], confirmedExpenseIds: ['a'] } as never);
    expect(tx.expense.updateMany).not.toHaveBeenCalled();
    expect(tx.expense.createMany.mock.calls[0][0].data[0].isCleared).toBe(false);
  });

  it('creates no empty batch for a confirm-only commit', async () => {
    const { service, importBatches } = build();
    const res = await service.commit('acc', 'u', { rows: [], markCleared: true, confirmedExpenseIds: ['a'] } as never);
    expect(importBatches.createBatch).not.toHaveBeenCalled();
    expect(res.batchId).toBeUndefined();
  });

  it('saves a Wise statement as Wise, and its guessed category never creates one (ABA-1040)', async () => {
    const { service, tx, importBatches } = build();
    const findFirst = jest.fn().mockResolvedValue({ id: 'travel' });
    Object.assign(tx, { category: { findFirst } });
    await service.commit('acc', 'u', { bankId: 'wise', rows: [{ ...row, suggestedCategoryName: 'Travel' }] } as never);
    expect(importBatches.createBatch.mock.calls[0][1]).toMatchObject({ source: 'wise' });
    expect(findFirst.mock.calls[0][0].where).toMatchObject({ accountId: 'acc', isDeleted: false, isArchived: false });
    expect(tx.expense.createMany.mock.calls[0][0].data[0].categoryId).toBe('travel');
  });
});
