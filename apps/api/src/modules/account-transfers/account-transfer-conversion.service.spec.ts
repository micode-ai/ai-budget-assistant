import { AccountTransferConversionService } from './account-transfer-conversion.service';
import { AccountTransferService } from './account-transfer.service';
import { currentActorId, privacyStorage } from '../../common/privacy/privacy-context';

const expense = (over: Record<string, unknown> = {}) => ({
  id: 'e1', accountId: 'main', userId: 'u1', date: new Date('2026-05-01'), amount: 500,
  currencyCode: 'PLN', description: 'Top-up', merchant: null, importBatchId: 'b1', isPrivate: false,
  isPlanned: false, isDebt: false, isDebtRepayment: false, relatedDebtIncomeId: null,
  isSplitReceivable: false, isRecurring: false, encryptedPayload: null, source: 'import',
  groupExpenseId: null, receiptUrl: null, receiptMimeType: null,
  _count: { shares: 0, splitParticipants: 0, refunds: 0, items: 0, documents: 0, expenseTags: 0, projectExpenses: 0 },
  ...over,
});

const income = {
  id: 'i1', accountId: 'savings', date: new Date('2026-05-02'), amount: 500, currencyCode: 'PLN',
  description: 'Incoming', importBatchId: null, encryptedPayload: null,
  _count: { documents: 0, incomeTags: 0, projectIncomes: 0 },
};

function setup(opts: { row?: unknown; role?: string; transfer?: unknown; updated?: number } = {}) {
  const updated = { count: opts.updated ?? 1 };
  const tx = {
    expense: { updateMany: jest.fn().mockResolvedValue(updated), findUnique: jest.fn().mockResolvedValue({ accountId: 'main' }) },
    income: { updateMany: jest.fn().mockResolvedValue(updated), findUnique: jest.fn().mockResolvedValue({ accountId: 'savings' }) },
    accountTransfer: {
      create: jest.fn(({ data }) => Promise.resolve(data)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = {
    accountMember: { findUnique: jest.fn().mockResolvedValue({ role: opts.role ?? 'owner', account: {} }) },
    accountTransfer: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(opts.transfer ?? null),
    },
    expense: { findFirst: jest.fn().mockResolvedValue(opts.row ?? expense()), findMany: jest.fn() },
    income: { findFirst: jest.fn().mockResolvedValue(income), findMany: jest.fn().mockResolvedValue([{ id: 'i1' }]) },
    installmentPayment: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const cache = { del: jest.fn().mockResolvedValue(undefined), delByPrefix: jest.fn().mockResolvedValue(undefined), incr: jest.fn(), set: jest.fn(), get: jest.fn() };
  const anomaly = { dismissForExpense: jest.fn() };
  const service = new AccountTransferConversionService(prisma as never, cache as never, anomaly as never);
  return { service, prisma, tx };
}

const dto = { localId: 'l1', kind: 'expense' as const, rowId: 'e1', otherAccountId: 'savings' };

describe('AccountTransferConversionService', () => {
  it('creates the transfer from the row and soft-deletes it, keeping the bank reference', async () => {
    const { service, tx } = setup();
    await service.convert('main', 'u1', dto);

    expect(tx.expense.updateMany).toHaveBeenCalledWith({
      where: { id: 'e1', accountId: 'main', isDeleted: false },
      data: { isDeleted: true, syncVersion: { increment: 1 } },
    });
    expect(tx.accountTransfer.create.mock.calls[0][0].data).toMatchObject({
      fromAccountId: 'main', toAccountId: 'savings', fromAmount: 500, toAmount: 500,
      notes: 'Top-up', importBatchId: 'b1', countAsIncome: false,
      supersededRows: [{ kind: 'expense', id: 'e1', converted: true }],
    });
  });

  it('merges a matching opposite row', async () => {
    const { service, tx } = setup();
    await service.convert('main', 'u1', { ...dto, counterpartId: 'i1' });

    expect(tx.income.updateMany).toHaveBeenCalled();
    expect(tx.accountTransfer.create.mock.calls[0][0].data.supersededRows).toHaveLength(2);
  });

  it('offers the opposite row as a candidate', async () => {
    const { service } = setup();
    const preview = await service.preview('main', 'u1', { kind: 'expense', rowId: 'e1', otherAccountId: 'savings' });

    expect(preview.candidates).toEqual([
      { id: 'i1', kind: 'income', date: '2026-05-02', amount: 500, currencyCode: 'PLN', description: 'Incoming', losses: [] },
    ]);
  });

  it.each([
    ['debt', { isDebt: true }],
    ['planned', { isPlanned: true }],
    ['recurring', { isRecurring: true }],
    ['group', { source: 'group' }],
    ['split', { _count: { ...expense()._count, shares: 2 } }],
    ['linked', { fuelLog: { id: 'f' } }],
    ['encrypted', { encryptedPayload: 'x' }],
  ])('refuses a %s row', async (blocker, over) => {
    const { service, tx } = setup({ row: expense(over) });
    await expect(service.convert('main', 'u1', dto)).rejects.toMatchObject({
      response: { code: 'CONVERT_BLOCKED', blocker },
    });
    expect(tx.accountTransfer.create).not.toHaveBeenCalled();
  });

  it('needs the received amount when the currencies differ', async () => {
    const { service } = setup();
    await expect(service.convert('main', 'u1', { ...dto, otherCurrency: 'EUR' })).rejects.toMatchObject({
      response: { code: 'CONVERT_AMOUNT_REQUIRED' },
    });
  });

  it('refuses a viewer', async () => {
    const { service } = setup({ role: 'viewer' });
    await expect(service.convert('main', 'u1', dto)).rejects.toThrow('view-only');
  });

  it('does not create a transfer when the row was already gone', async () => {
    const { service, tx } = setup({ updated: 0 });
    await expect(service.convert('main', 'u1', dto)).rejects.toMatchObject({
      response: { code: 'CONVERT_ROW_GONE' },
    });
    expect(tx.accountTransfer.create).not.toHaveBeenCalled();
  });

  it('undo restores the rows and removes the transfer', async () => {
    const { service, tx } = setup({
      transfer: {
        id: 't1', fromAccountId: 'main', toAccountId: 'savings',
        supersededRows: [{ kind: 'expense', id: 'e1', converted: true }],
      },
    });
    await service.undo('main', 'u1', 'l1');

    expect(tx.accountTransfer.updateMany).toHaveBeenCalled();
    expect(tx.expense.updateMany.mock.calls[0][0].data.isDeleted).toBe(false);
  });

  it('refuses to undo an import-paired transfer', async () => {
    const { service } = setup({
      transfer: { id: 't1', fromAccountId: 'main', toAccountId: 'savings', supersededRows: [{ kind: 'income', id: 'i1' }] },
    });
    await expect(service.undo('main', 'u1', 't1')).rejects.toMatchObject({
      response: { code: 'NOT_A_CONVERSION' },
    });
  });
});

describe('deleting a converted transfer', () => {
  it('gives the converted entry back', async () => {
    const actors: unknown[] = [];
    const updateMany = jest.fn(async (_args: unknown) => void actors.push(currentActorId()));
    const findUnique = jest.fn().mockResolvedValue({ accountId: 'original' });
    const tx = { accountTransfer: { update: jest.fn() }, expense: { updateMany, findUnique }, income: {} };
    const prisma = {
      accountMember: { findUnique: jest.fn().mockResolvedValue({ role: 'owner', account: {} }) },
      accountTransfer: {
        findFirst: jest.fn().mockResolvedValue({
          id: 't1', fromAccountId: 'main', toAccountId: 'savings', countAsIncome: false,
          supersededRows: [{ kind: 'expense', id: 'e1', converted: true }],
        }),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };

    const cache = { incr: jest.fn(), del: jest.fn().mockResolvedValue(undefined), delByPrefix: jest.fn().mockResolvedValue(undefined) };

    await privacyStorage.run({ viewerId: 'u1', actorId: 'u1' }, () =>
      new AccountTransferService(prisma as never, cache as never).remove('main', 'u1', 't1'),
    );

    expect(updateMany.mock.calls[0][0]).toMatchObject({ where: { id: 'e1' }, data: { isDeleted: false } });
    // The transfer's accounts can be edited after the conversion: the entry's own may be neither.
    expect((updateMany.mock.calls[0][0] as { where: object }).where).not.toHaveProperty('accountId');
    // With an actor the private-expense guard would skip another member's entry.
    expect(actors.every((a) => a === undefined)).toBe(true);
  });
});
