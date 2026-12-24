import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BackupsService } from './backups.service';

// Critical backup paths:
//   1. Receipt images must be stripped from the export (they're binary blobs that
//      balloon JSON size ~4-6× and the restore never reads them back).
//   2. Restore must remap backup category IDs to the IDs that were created in the
//      target account — source IDs are global PKs and collide otherwise.
//   3. Any per-row restore failure must roll back the entire transaction.

function makeBackupData(overrides: Record<string, any> = {}) {
  return JSON.stringify({
    version: 1,
    data: {
      categories: [],
      tags: [],
      projects: [],
      budgets: [],
      walletBalances: [],
      expenses: [],
      incomes: [],
      currencyExchanges: [],
      ...overrides,
    },
  });
}

function makePrisma(overrides: Record<string, any> = {}) {
  return {
    account: {
      findUnique: jest.fn().mockResolvedValue({
        encryptionEnabled: false,
        encryptionTier: null,
      }),
    },
    expense: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    income: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    budget: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    category: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    tag: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    child: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    project: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    walletBalance: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    currencyExchange: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    backupHistory: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn(async (cb: any) => cb(makeTxClient())),
    ...overrides,
  };
}

function makeTxClient(overrides: Record<string, any> = {}) {
  return {
    category: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: `new-${data.name}` })),
      update: jest.fn().mockResolvedValue({}),
    },
    tag: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: `new-tag-${data.name}` })),
      update: jest.fn().mockResolvedValue({}),
    },
    project: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: `new-proj-${data.clientId}` })),
      update: jest.fn().mockResolvedValue({}),
    },
    child: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: `new-child-${data.name}` })),
      update: jest.fn().mockResolvedValue({}),
    },
    expenseChild: { upsert: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    budget: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    },
    walletBalance: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    },
    expense: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: `new-exp-${data.clientId}` })),
      update: jest.fn().mockResolvedValue({}),
    },
    income: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: `new-inc-${data.clientId}` })),
      update: jest.fn().mockResolvedValue({}),
    },
    expenseItem: { createMany: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    expenseTag: { upsert: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    projectExpense: { upsert: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    incomeTag: { upsert: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    projectIncome: { upsert: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({}) },
    currencyExchange: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    },
    ...overrides,
  };
}

describe('BackupsService — exportBackup', () => {
  it('throws NotFoundException when account does not exist', async () => {
    const prisma = makePrisma({
      account: { findUnique: jest.fn().mockResolvedValue(null) },
    });
    const service = new BackupsService(prisma as any);

    await expect(service.exportBackup('no-acc', 'u1')).rejects.toThrow(NotFoundException);
  });

  it('never reads inbound e-receipt staging rows into a backup (ABA-644)', async () => {
    const prisma: any = makePrisma({
      inboundReceipt: { findMany: jest.fn() },
      inboundMailAddress: { findMany: jest.fn() },
    });
    const service = new BackupsService(prisma as any);

    const { jsonStr } = await service.exportBackup('acc-1', 'u1');

    expect(prisma.inboundReceipt.findMany).not.toHaveBeenCalled();
    expect(prisma.inboundMailAddress.findMany).not.toHaveBeenCalled();
    expect(Object.keys(JSON.parse(jsonStr).data)).not.toEqual(expect.arrayContaining(['inboundReceipts']));
  });

  it('never loads receiptImage: it is selected away, so it is absent from the JSON output', async () => {
    const prisma = makePrisma({
      expense: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'exp-1',
            items: [],
            expenseTags: [],
            categorySplits: [],
            projectExpenses: [],
          },
        ]),
      },
    });
    const service = new BackupsService(prisma as any);

    const { jsonStr } = await service.exportBackup('acc-1', 'u1');
    const parsed = JSON.parse(jsonStr);

    // The blob is never loaded: the query selects every column EXCEPT receiptImage (so the
    // 1.5 MB buffers never reach the heap), and the key is absent from the JSON.
    const select = (prisma.expense.findMany as jest.Mock).mock.calls[0][0].select;
    expect(select).not.toHaveProperty('receiptImage');
    expect(select.receiptMimeType).toBe(true);
    expect(select.id).toBe(true);
    expect(parsed.data.expenses[0]).not.toHaveProperty('receiptImage');
  });

  // Long receipt: parts 2..N follow part 1's policy (receiptImage is stripped), so
  // they are never queried and never serialized — a backup carries no receipt bytes.
  it('never exports receipt parts: not queried, and stripped if a row carries them', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'exp-1',
        receiptImage: Buffer.from([1]),
        receiptParts: [{ id: 'p', index: 2, image: Buffer.from([2]), mimeType: 'image/jpeg' }],
        items: [],
        expenseTags: [],
        categorySplits: [],
        projectExpenses: [],
      },
    ]);
    const service = new BackupsService(makePrisma({ expense: { findMany } }) as any);
    const { jsonStr } = await service.exportBackup('acc-1', 'u1');
    expect(findMany.mock.calls[0][0].select).not.toHaveProperty('receiptParts');
    expect(findMany.mock.calls[0][0].select).not.toHaveProperty('receiptImage');
    expect(JSON.parse(jsonStr).data.expenses[0]).not.toHaveProperty('receiptParts');
  });

  it('throws BadRequestException when serialized JSON exceeds 50 MB', async () => {
    // Generate an expense whose description alone pushes the payload over the limit
    const bigStr = 'x'.repeat(52 * 1024 * 1024);
    const prisma = makePrisma({
      expense: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'exp-1', description: bigStr, receiptImage: null, items: [], expenseTags: [], categorySplits: [], projectExpenses: [] },
        ]),
      },
    });
    const service = new BackupsService(prisma as any);

    await expect(service.exportBackup('acc-1', 'u1')).rejects.toThrow(BadRequestException);
  });
});

describe('BackupsService — restoreBackup (validation)', () => {
  it('throws BadRequestException for non-JSON input', async () => {
    const service = new BackupsService(makePrisma() as any);
    await expect(service.restoreBackup('acc', 'u', { data: 'not json', overwrite: false })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws BadRequestException when backup version is unsupported', async () => {
    const service = new BackupsService(makePrisma() as any);
    await expect(
      service.restoreBackup('acc', 'u', {
        data: JSON.stringify({ version: 99, data: {} }),
        overwrite: false,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws BadRequestException when data field is missing', async () => {
    const service = new BackupsService(makePrisma() as any);
    await expect(
      service.restoreBackup('acc', 'u', {
        data: JSON.stringify({ version: 1 }),
        overwrite: false,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('BackupsService — restoreBackup (category ID remapping)', () => {
  it('remaps expense.categoryId from the backup id to the freshly-created account id', async () => {
    const tx = makeTxClient({
      category: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }) => Promise.resolve({ id: `account-cat-${data.name}` })),
        update: jest.fn().mockResolvedValue({}),
      },
    });
    const prisma = makePrisma({
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    });
    const service = new BackupsService(prisma as any);

    const backupData = makeBackupData({
      categories: [{ id: 'backup-cat-1', name: 'Food', type: 'expense', icon: null, color: null }],
      expenses: [
        {
          clientId: 'exp-c1',
          categoryId: 'backup-cat-1',
          amount: 100,
          currencyCode: 'USD',
          date: '2026-01-01',
        },
      ],
    });

    await service.restoreBackup('acc-1', 'u1', { data: backupData, overwrite: false });

    // The expense.create call must use the remapped category ID, not the backup ID
    const expenseCreateCall = tx.expense.create.mock.calls[0][0];
    expect(expenseCreateCall.data.categoryId).toBe('account-cat-Food');
    expect(expenseCreateCall.data.categoryId).not.toBe('backup-cat-1');
  });

  it('sets categoryId to null when the category was not present in the backup', async () => {
    const tx = makeTxClient();
    const prisma = makePrisma({
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    });
    const service = new BackupsService(prisma as any);

    const backupData = makeBackupData({
      expenses: [
        {
          clientId: 'exp-c2',
          categoryId: 'missing-cat-id',
          amount: 50,
          currencyCode: 'EUR',
          date: '2026-01-01',
        },
      ],
    });

    await service.restoreBackup('acc-1', 'u1', { data: backupData, overwrite: false });

    const expenseCreateCall = tx.expense.create.mock.calls[0][0];
    expect(expenseCreateCall.data.categoryId).toBeNull();
  });
});

describe('BackupsService — restoreBackup (atomic rollback)', () => {
  it('returns empty counts and the error list when a row fails, without throwing', async () => {
    const tx = makeTxClient({
      category: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(new Error('DB constraint')),
        update: jest.fn().mockResolvedValue({}),
      },
    });

    // The mock must propagate whatever the callback throws so the service's
    // outer try/catch can inspect it and handle RestoreAbort correctly.
    const prisma = makePrisma({
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    });

    const service = new BackupsService(prisma as any);
    const backupData = makeBackupData({
      categories: [{ id: 'c1', name: 'Fail', type: 'expense', icon: null, color: null }],
    });

    const result = await service.restoreBackup('acc-1', 'u1', { data: backupData, overwrite: false });

    // A failure → whole restore rolled back → empty counts, non-empty errors
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.restoredCounts).toEqual({});
  });
});

describe('BackupsService — restoreBackup (children and fields)', () => {
  function restoreWith(tx: any, data: Record<string, any>, overwrite = false) {
    const prisma = makePrisma({ $transaction: jest.fn(async (cb: any) => cb(tx)) });
    return new BackupsService(prisma as any).restoreBackup('acc-1', 'u1', { data: makeBackupData(data), overwrite });
  }

  const backup = {
    categories: [{ id: 'b-cat', name: 'Food', type: 'expense' }],
    tags: [{ id: 'b-tag', name: 'weekly' }],
    projects: [{ id: 'b-proj', clientId: 'proj-c', name: 'Trip' }],
    expenses: [{
      clientId: 'exp-c', categoryId: 'b-cat', amount: 30, currencyCode: 'PLN', date: '2026-01-01',
      merchant: 'Shop', depositAmount: 1.5, isDebt: true, debtContactName: 'Ann', recurringId: 'r-1', recurringPeriod: 'monthly',
      items: [{ description: 'Milk', categoryId: 'b-cat', totalPrice: 5, quantity: 1, unitPrice: 5 }],
      categorySplits: [
        { categoryId: 'b-cat', amount: 20, percentage: 66.67 },
        { categoryId: 'gone-cat', amount: 10, percentage: 33.33 },
      ],
      expenseTags: [{ tagId: 'b-tag' }, { tagId: 'unknown-tag' }],
      projectExpenses: [{ projectId: 'b-proj' }],
    }],
    incomes: [{
      clientId: 'inc-c', amount: 100, currencyCode: 'PLN', date: '2026-01-02', source: 'import',
      incomeTags: [{ tagId: 'b-tag' }], projectIncomes: [{ projectId: 'b-proj' }],
    }],
  };

  it('restores the expense fields that used to be dropped', async () => {
    const tx = makeTxClient();
    await restoreWith(tx, backup);
    expect(tx.expense.create.mock.calls[0][0].data).toMatchObject({
      merchant: 'Shop', depositAmount: 1.5, isDebt: true, debtContactName: 'Ann', recurringId: 'r-1', recurringPeriod: 'monthly',
    });
  });

  it('restores line items, splits, tags and project links against the new ids', async () => {
    const tx = makeTxClient();
    const res = await restoreWith(tx, backup);
    expect(res.errors).toEqual([]);

    const items = tx.expenseItem.createMany.mock.calls[0][0].data;
    expect(items).toEqual([expect.objectContaining({ expenseId: 'new-exp-exp-c', description: 'Milk', categoryId: 'new-Food' })]);

    // The split whose category was not in the backup is dropped, not left dangling.
    const splits = tx.expenseCategorySplit.createMany.mock.calls[0][0].data;
    expect(splits).toEqual([expect.objectContaining({ expenseId: 'new-exp-exp-c', categoryId: 'new-Food', amount: 20 })]);

    expect(tx.expenseTag.upsert).toHaveBeenCalledTimes(1);
    expect(tx.expenseTag.upsert.mock.calls[0][0].create).toEqual({ expenseId: 'new-exp-exp-c', tagId: 'new-tag-weekly' });
    expect(tx.projectExpense.upsert.mock.calls[0][0].create).toEqual({ projectId: 'new-proj-proj-c', expenseId: 'new-exp-exp-c' });

    expect(tx.income.create.mock.calls[0][0].data.source).toBe('import');
    expect(tx.incomeTag.upsert.mock.calls[0][0].create).toEqual({ incomeId: 'new-inc-inc-c', tagId: 'new-tag-weekly' });
    expect(tx.projectIncome.upsert.mock.calls[0][0].create).toEqual({ projectId: 'new-proj-proj-c', incomeId: 'new-inc-inc-c' });
  });

  it('ignores receipt parts in a backup file, as it ignores the receipt image', async () => {
    const tx: any = makeTxClient({ expenseReceiptPart: { createMany: jest.fn(), deleteMany: jest.fn() } });
    const withParts = {
      ...backup,
      expenses: [{ ...backup.expenses[0], receiptParts: [{ id: 'src-part', index: 2, image: { type: 'Buffer', data: [1] }, mimeType: 'image/jpeg' }] }],
    };
    const res = await restoreWith(tx, withParts);
    expect(res.errors).toEqual([]);
    expect(tx.expenseReceiptPart.createMany).not.toHaveBeenCalled();
    expect(tx.expenseReceiptPart.deleteMany).not.toHaveBeenCalled();
    expect(tx.expense.create.mock.calls[0][0].data).not.toHaveProperty('receiptParts');
  });

  it("never restores source 'group' or an isSplitReceivable flag (ABA-660 review M2)", async () => {
    const tx = makeTxClient();
    await restoreWith(tx, {
      expenses: [{ clientId: 'e-g', amount: 5, currencyCode: 'PLN', date: '2026-01-01', source: 'group', isSplitReceivable: true }],
      incomes: [{ clientId: 'i-g', amount: 5, currencyCode: 'PLN', date: '2026-01-01', source: 'group', isSplitReceivable: true }],
    });
    expect(tx.expense.create.mock.calls[0][0].data).toMatchObject({ source: 'manual', isSplitReceivable: false });
    expect(tx.income.create.mock.calls[0][0].data).toMatchObject({ source: 'manual', isSplitReceivable: false });
  });

  it('keeps the author of an income it overwrites, so their documents stay theirs', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'i-1' });
    const tx = {
      income: { findFirst: jest.fn().mockResolvedValue({ id: 'i-1', userId: 'author' }), update },
      incomeTag: { updateMany: jest.fn() },
      projectIncome: { updateMany: jest.fn() },
    };
    await restoreWith(tx, { incomes: [{ clientId: 'c1', amount: 1, date: '2026-01-02' }] }, true);

    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].data).not.toHaveProperty('userId');
  });

  it('retires the existing children before re-creating them on overwrite', async () => {
    const tx = makeTxClient();
    tx.expense.findFirst = jest.fn().mockImplementation(({ where }) =>
      Promise.resolve(where.clientId === 'exp-c' && !where.externalRef ? { id: 'existing-exp' } : null));
    await restoreWith(tx, backup, true);

    expect(tx.expense.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'existing-exp' } }));
    expect(tx.expenseItem.updateMany).toHaveBeenCalledWith({ where: { expenseId: 'existing-exp', isDeleted: false }, data: { isDeleted: true } });
    expect(tx.expenseItem.createMany.mock.calls[0][0].data[0].expenseId).toBe('existing-exp');
  });

  it('keeps externalRef unless another row in the account already holds it', async () => {
    const tx = makeTxClient();
    tx.expense.findFirst = jest.fn().mockImplementation(({ where }) =>
      Promise.resolve(where.externalRef === 'taken' ? { id: 'other' } : null));
    await restoreWith(tx, {
      expenses: [
        { clientId: 'a', amount: 1, date: '2026-01-01', externalRef: 'taken' },
        { clientId: 'b', amount: 1, date: '2026-01-01', externalRef: 'free' },
      ],
    });
    expect(tx.expense.create.mock.calls[0][0].data.externalRef).toBeNull();
    expect(tx.expense.create.mock.calls[1][0].data.externalRef).toBe('free');
  });
});

describe('BackupsController — restore guard', () => {
  it('blocks viewers from restoring into an account', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { BackupsController } = require('./backups.controller');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ViewerBlockGuard } = require('../accounts/guards/account-role.guard');
    const guards = Reflect.getMetadata('__guards__', BackupsController.prototype.restoreBackup) ?? [];
    expect(guards.some((g: unknown) => g instanceof ViewerBlockGuard)).toBe(true);
  });
});

describe('BackupsService — children (child costs)', () => {
  it('export includes children and links; restore remaps ids', async () => {
    // Export: children are read account-scoped and the expense links ride along with each expense.
    const prisma: any = makePrisma();
    prisma.child.findMany.mockResolvedValue([{ id: 'src-child', accountId: 'acc-src', name: 'Ala', color: '#ff0000', clientId: 'local-a' }]);
    prisma.expense.findMany.mockResolvedValue([{ id: 'src-exp', clientId: 'exp-c', expenseChildren: [{ childId: 'src-child', share: 1 }] }]);
    const { jsonStr } = await new BackupsService(prisma).exportBackup('acc-src', 'u1');
    expect(prisma.child.findMany).toHaveBeenCalledWith({ where: { accountId: 'acc-src', isDeleted: false } });
    expect(prisma.expense.findMany.mock.calls[0][0].select.expenseChildren).toEqual({ where: { isDeleted: false } });
    const exported = JSON.parse(jsonStr);
    expect(exported.data.children).toHaveLength(1);
    expect(exported.entityCounts.children).toBe(1);
    expect(exported.data.expenses[0].expenseChildren).toEqual([{ childId: 'src-child', share: 1 }]);

    // Restore into another account: new child row (source id never reused) and every
    // reference — links, line items, benefit incomes — points at it.
    const tx: any = makeTxClient();
    const restorePrisma = makePrisma({ $transaction: jest.fn(async (cb: any) => cb(tx)) });
    const res = await new BackupsService(restorePrisma as any).restoreBackup('acc-1', 'u1', {
      data: makeBackupData({
        children: [{ id: 'src-child', name: 'Ala', color: '#ff0000', clientId: 'local-a', archivedAt: null }],
        expenses: [{
          clientId: 'exp-c', amount: 30, currencyCode: 'PLN', date: '2026-01-01',
          items: [
            { description: 'Pieluchy', totalPrice: 20, childId: 'src-child' },
            { description: 'Mleko', totalPrice: 10, childId: 'unknown-child' },
          ],
          expenseChildren: [{ childId: 'src-child', share: 1 }, { childId: 'unknown-child', share: 1 }],
        }],
        incomes: [{ clientId: 'inc-c', amount: 800, currencyCode: 'PLN', date: '2026-01-02', childBenefitChildId: 'src-child' }],
      }),
      overwrite: false,
    });
    expect(res.errors).toEqual([]);
    expect(res.restoredCounts.children).toBe(1);

    const childData = tx.child.create.mock.calls[0][0].data;
    expect(childData).not.toHaveProperty('id');
    expect(childData).toMatchObject({ accountId: 'acc-1', name: 'Ala', color: '#ff0000' });

    const items = tx.expenseItem.createMany.mock.calls[0][0].data;
    expect(items.map((i: any) => i.childId)).toEqual(['new-child-Ala', null]);

    expect(tx.expenseChild.upsert).toHaveBeenCalledTimes(1);
    expect(tx.expenseChild.upsert.mock.calls[0][0]).toEqual({
      where: { expenseId_childId: { expenseId: 'new-exp-exp-c', childId: 'new-child-Ala' } },
      create: { expenseId: 'new-exp-exp-c', childId: 'new-child-Ala', share: 1 },
      update: { share: 1, isDeleted: false },
    });

    expect(tx.income.create.mock.calls[0][0].data.childBenefitChildId).toBe('new-child-Ala');
  });

  it('maps a backup child onto an existing same-name child instead of duplicating it', async () => {
    const tx: any = makeTxClient();
    tx.child.findFirst = jest.fn().mockResolvedValue({ id: 'existing-child' });
    const prisma = makePrisma({ $transaction: jest.fn(async (cb: any) => cb(tx)) });
    await new BackupsService(prisma as any).restoreBackup('acc-1', 'u1', {
      data: makeBackupData({
        children: [{ id: 'src-child', name: 'Ala' }],
        incomes: [{ clientId: 'inc-c', amount: 800, currencyCode: 'PLN', date: '2026-01-02', childBenefitChildId: 'src-child' }],
      }),
      overwrite: false,
    });
    expect(tx.child.create).not.toHaveBeenCalled();
    expect(tx.income.create.mock.calls[0][0].data.childBenefitChildId).toBe('existing-child');
  });
});

describe('BackupsService — children restore hardening', () => {
  function restore(tx: any, data: Record<string, any>) {
    const prisma = makePrisma({ $transaction: jest.fn(async (cb: any) => cb(tx)) });
    return new BackupsService(prisma as any).restoreBackup('acc-1', 'u1', { data: makeBackupData(data), overwrite: false });
  }

  it('revives a soft-deleted same-name child instead of linking to a deleted row', async () => {
    const tx: any = makeTxClient();
    tx.child.findFirst = jest.fn().mockResolvedValue({ id: 'deleted-child', isDeleted: true });
    const res = await restore(tx, {
      children: [{ id: 'src-child', name: 'Ala', color: '#00ff00' }],
      incomes: [{ clientId: 'inc-c', amount: 800, currencyCode: 'PLN', date: '2026-01-02', childBenefitChildId: 'src-child' }],
    });
    expect(res.errors).toEqual([]);
    expect(tx.child.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'deleted-child' },
      data: expect.objectContaining({ isDeleted: false }),
    }));
    expect(res.restoredCounts.children).toBe(1);
    expect(tx.income.create.mock.calls[0][0].data.childBenefitChildId).toBe('deleted-child');
  });

  it.each([['NaN', 'abc'], ['zero', 0], ['negative', -0.5], ['too large', 10], ['over one', 1.5]])(
    'skips a link with an invalid share (%s) instead of aborting the restore',
    async (_label, share) => {
      const tx: any = makeTxClient();
      const res = await restore(tx, {
        children: [{ id: 'src-child', name: 'Ala' }],
        expenses: [{ clientId: 'exp-c', amount: 30, currencyCode: 'PLN', date: '2026-01-01', expenseChildren: [{ childId: 'src-child', share }] }],
      });
      expect(res.errors).toEqual([]);
      expect(tx.expenseChild.upsert).not.toHaveBeenCalled();
    },
  );
});

describe('BackupsService freshness', () => {
  it('reports the last export, live transaction count and encryption tier, scoped to the caller', async () => {
    const prisma = {
      backupHistory: { findFirst: jest.fn().mockResolvedValue({ createdAt: new Date('2026-01-02T03:04:05Z') }) },
      expense: { count: jest.fn().mockResolvedValue(120) },
      income: { count: jest.fn().mockResolvedValue(5) },
      account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 2 }) },
    };
    const service = new BackupsService(prisma as never);
    await expect(service.getStatus('acc', 'user')).resolves.toEqual({
      lastBackupAt: '2026-01-02T03:04:05.000Z',
      transactionCount: 125,
      encryptionTier: 2,
    });
    expect(prisma.backupHistory.findFirst.mock.calls[0][0].where).toEqual({ accountId: 'acc', userId: 'user' });
    expect(prisma.expense.count.mock.calls[0][0].where).toEqual({ accountId: 'acc', isDeleted: false, isPlanned: false });
  });

  it('discards only a recent record of the caller in this account', async () => {
    const prisma = { backupHistory: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) } };
    await new BackupsService(prisma as never).discardRecord('acc', 'user', 'rec');
    const where = prisma.backupHistory.deleteMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ id: 'rec', accountId: 'acc', userId: 'user' });
    expect(Date.now() - where.createdAt.gte.getTime()).toBeLessThanOrEqual(60 * 60 * 1000 + 1000);
  });
});
