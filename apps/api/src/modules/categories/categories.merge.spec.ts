import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CategoriesService } from './categories.service';

const dec = (n: number) => ({ add: (o: any) => dec(n + o.n), n });

function setup(
  cats: Record<string, any>,
  opts: { encrypted?: number; itemsEncrypted?: number; allocs?: any[]; existing?: any } = {},
) {
  const upd = () => jest.fn().mockResolvedValue({ count: 2 });
  const tx: any = {
    expense: { count: jest.fn().mockResolvedValue(opts.encrypted ?? 0), updateMany: upd() },
    income: { count: jest.fn().mockResolvedValue(0), updateMany: upd() },
    expenseCategorySplit: { count: jest.fn().mockResolvedValue(0), updateMany: upd() },
    expenseItem: { count: jest.fn().mockResolvedValue(opts.itemsEncrypted ?? 0), updateMany: upd() },
    merchantCategoryRule: { updateMany: upd() },
    productCategoryRule: { updateMany: upd() },
    budgetCategory: {
      findMany: jest.fn().mockResolvedValue(opts.allocs ?? []),
      findFirst: jest.fn().mockResolvedValue(opts.existing ?? null),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn(),
    },
    category: { updateMany: upd(), update: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    category: {
      findFirst: jest.fn().mockImplementation(({ where }: any) => {
        const id = where.AND[1].OR[0].id;
        return Promise.resolve(cats[id] ?? null);
      }),
    },
    $transaction: jest.fn((fn: any) => fn(tx)),
  };
  const cache: any = { incr: jest.fn().mockResolvedValue(1) };
  return { service: new CategoriesService(prisma, {} as any, cache), tx, cache };
}

const base = { isDeleted: false, accountId: 'acc', type: 'expense', parentId: null, encryptedPayload: null };

describe('CategoriesService.merge', () => {
  it('repoints records, soft-deletes the source and bumps the chat cache', async () => {
    const { service, tx, cache } = setup({ a: { ...base, id: 'a' }, b: { ...base, id: 'b' } });
    const r = await service.merge('acc', 'a', 'b');
    expect(tx.expense.updateMany).toHaveBeenCalledWith({
      where: { accountId: 'acc', categoryId: 'a', encryptedPayload: null },
      data: { categoryId: 'b', updatedAt: expect.any(Date) },
    });
    expect(tx.merchantCategoryRule.updateMany).toHaveBeenCalled();
    expect(tx.category.updateMany).toHaveBeenCalledWith({
      where: { accountId: 'acc', parentId: 'a', isDeleted: false },
      data: { parentId: 'b', updatedAt: expect.any(Date) },
    });
    expect(tx.category.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { isDeleted: true } });
    expect(cache.incr).toHaveBeenCalled();
    expect(r.moved.expenses).toBe(2);
  });

  it('sums allocations when the target already has one in the same budget', async () => {
    const { service, tx } = setup(
      { a: { ...base, id: 'a' }, b: { ...base, id: 'b' } },
      { allocs: [{ id: 'ba', budgetId: 'bud', isDeleted: false, amount: dec(0) && { n: 30 } }], existing: { id: 'bb', isDeleted: false, amount: dec(70) } },
    );
    await service.merge('acc', 'a', 'b');
    expect(tx.budgetCategory.update).toHaveBeenCalledWith({ where: { id: 'bb' }, data: { amount: expect.objectContaining({ n: 100 }) } });
    expect(tx.budgetCategory.update).toHaveBeenCalledWith({ where: { id: 'ba' }, data: { isDeleted: true } });
  });

  it('flattens children to roots when the target is itself a child', async () => {
    const { service, tx } = setup({ a: { ...base, id: 'a' }, b: { ...base, id: 'b', parentId: 'p' } });
    await service.merge('acc', 'a', 'b');
    expect(tx.category.updateMany).toHaveBeenCalledWith({
      where: { accountId: 'acc', parentId: 'a', isDeleted: false },
      data: { parentId: null, updatedAt: expect.any(Date) },
    });
  });

  it('bumps updatedAt on every repointed transaction row so other devices pull the move, without touching syncVersion', async () => {
    const { service, tx } = setup({ a: { ...base, id: 'a' }, b: { ...base, id: 'b' } });
    await service.merge('acc', 'a', 'b');
    for (const model of [tx.expense, tx.income, tx.expenseCategorySplit, tx.expenseItem]) {
      const repoint = model.updateMany.mock.calls.find((c: any[]) => c[0].data.categoryId === 'b');
      expect(repoint).toBeDefined();
      expect(repoint[0].data.updatedAt).toBeInstanceOf(Date);
      expect(repoint[0].data).not.toHaveProperty('syncVersion');
    }
    // Parents of moved splits / line items are touched (their own row did not change).
    expect(tx.expense.updateMany).toHaveBeenCalledWith({
      where: {
        accountId: 'acc',
        OR: [
          { categorySplits: { some: { categoryId: 'a', encryptedPayload: null } } },
          { items: { some: { categoryId: 'a', encryptedPayload: null } } },
        ],
      },
      data: { updatedAt: expect.any(Date) },
    });
  });

  it('never moves an encrypted row, deleted ones included (their sealed payload names the source)', async () => {
    const { service, tx } = setup({ a: { ...base, id: 'a' }, b: { ...base, id: 'b' } });
    await service.merge('acc', 'a', 'b');
    for (const model of [tx.expense, tx.income, tx.expenseCategorySplit, tx.expenseItem]) {
      const repoint = model.updateMany.mock.calls.find((c: any[]) => c[0].data.categoryId === 'b');
      expect(repoint[0].where.encryptedPayload).toBeNull();
      expect(repoint[0].where).not.toHaveProperty('isDeleted');
    }
  });

  it('refuses when a live encrypted receipt line item sits on the source', async () => {
    const { service, tx } = setup({ a: { ...base, id: 'a' }, b: { ...base, id: 'b' } }, { itemsEncrypted: 1 });
    await expect(service.merge('acc', 'a', 'b')).rejects.toThrow(BadRequestException);
    expect(tx.expense.updateMany).not.toHaveBeenCalled();
  });

  it('rejects self, type mismatch, system source, missing and encrypted', async () => {
    const cats = {
      a: { ...base, id: 'a' },
      inc: { ...base, id: 'inc', type: 'income' },
      sys: { ...base, id: 'sys', accountId: null },
    };
    const { service } = setup(cats);
    await expect(service.merge('acc', 'a', 'a')).rejects.toThrow(BadRequestException);
    await expect(service.merge('acc', 'a', 'inc')).rejects.toThrow(BadRequestException);
    await expect(service.merge('acc', 'sys', 'a')).rejects.toThrow(BadRequestException);
    await expect(service.merge('acc', 'zzz', 'a')).rejects.toThrow(NotFoundException);
    await expect(service.merge('acc', 'a', 'zzz')).rejects.toThrow(NotFoundException);
    const enc = setup({ a: { ...base, id: 'a' }, b: { ...base, id: 'b' } }, { encrypted: 1 });
    await expect(enc.service.merge('acc', 'a', 'b')).rejects.toThrow(BadRequestException);
  });
});
