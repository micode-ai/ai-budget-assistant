import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CategoriesService } from './categories.service';

const dec = (n: number) => ({ add: (o: any) => dec(n + o.n), n });

function setup(cats: Record<string, any>, opts: { encrypted?: number; allocs?: any[]; existing?: any } = {}) {
  const upd = () => jest.fn().mockResolvedValue({ count: 2 });
  const tx: any = {
    expense: { count: jest.fn().mockResolvedValue(opts.encrypted ?? 0), updateMany: upd() },
    income: { count: jest.fn().mockResolvedValue(0), updateMany: upd() },
    expenseCategorySplit: { count: jest.fn().mockResolvedValue(0), updateMany: upd() },
    expenseItem: { updateMany: upd() },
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
    expect(tx.expense.updateMany).toHaveBeenCalledWith({ where: { accountId: 'acc', categoryId: 'a' }, data: { categoryId: 'b' } });
    expect(tx.merchantCategoryRule.updateMany).toHaveBeenCalled();
    expect(tx.category.updateMany).toHaveBeenCalledWith({ where: { parentId: 'a', isDeleted: false }, data: { parentId: 'b' } });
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
    expect(tx.category.updateMany).toHaveBeenCalledWith({ where: { parentId: 'a', isDeleted: false }, data: { parentId: null } });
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
