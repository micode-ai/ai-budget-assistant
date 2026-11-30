import { ExpensesService } from './expenses.service';

function makeService(rows: any[] = [], total = 0, groups: any[] = []) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const count = jest.fn().mockResolvedValue(total);
  const groupBy = jest.fn().mockResolvedValue(groups);
  const prisma: any = { expense: { findMany, count, groupBy } };
  const service = new (ExpensesService as any)(prisma);
  return { service: service as ExpensesService, findMany, count, groupBy };
}

describe('ExpensesService.listReceipts', () => {
  it('scopes to the account, requires an image and never selects the bytes', async () => {
    const { service, findMany } = makeService();
    await service.listReceipts('acc-1', {});
    const args = findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({ accountId: 'acc-1', isDeleted: false, receiptImage: { not: null } });
    expect(args.select.receiptImage).toBeUndefined();
    expect(args.orderBy).toEqual([{ date: 'desc' }, { id: 'desc' }]);
    expect(args.where.encryptedPayload).toBeUndefined();
  });

  it('applies date, amount and text filters and excludes encrypted rows', async () => {
    const { service, findMany } = makeService();
    await service.listReceipts('acc-1', {
      startDate: '2026-01-01', endDate: '2026-02-01', minAmount: 10, maxAmount: 50, search: ' lidl ',
    });
    const { where } = findMany.mock.calls[0][0];
    expect(where.date.gte).toEqual(new Date('2026-01-01'));
    expect(where.date.lte).toEqual(new Date('2026-02-01T23:59:59.999Z'));
    expect(where.amount).toEqual({ gte: 10, lte: 50 });
    expect(where.OR[0].merchant.contains).toBe('lidl');
    expect(where.encryptedPayload).toBeNull();
  });

  it('flags encrypted rows and paginates', async () => {
    const row = { id: 'e1', clientId: null, merchant: null, description: null, amount: '12.5',
      currencyCode: 'PLN', date: new Date('2026-03-01'), encryptedPayload: 'x' };
    const { service } = makeService([row], 61);
    const res = await service.listReceipts('acc-1', { page: 2, limit: 30 });
    expect(res.data[0]).toMatchObject({ id: 'e1', amount: 12.5, encrypted: true });
    expect(res.pagination).toMatchObject({ page: 2, total: 61, totalPages: 3, hasNext: true, hasPrev: true });
  });

  it('filters by exact merchant and category, and keeps the end day inclusive', async () => {
    const { service, findMany } = makeService();
    await service.listReceipts('acc-1', { merchant: ' Lidl ', categoryId: 'cat-1', endDate: '2026-03-31' });
    const { where } = findMany.mock.calls[0][0];
    expect(where.merchant).toEqual({ equals: 'Lidl', mode: 'insensitive' });
    expect(where.category).toEqual({ is: { OR: [{ id: 'cat-1' }, { clientId: 'cat-1' }] } });
    expect(where.date.lte.toISOString()).toBe('2026-03-31T23:59:59.999Z');
    expect(where.encryptedPayload).toBeNull();
  });

  it('marks PDF receipts', async () => {
    const row = { id: 'e1', clientId: null, merchant: 'X', description: null, amount: '1',
      currencyCode: 'PLN', date: new Date('2026-03-01'), encryptedPayload: null, receiptMimeType: 'application/pdf' };
    const { service } = makeService([row], 1);
    const res = await service.listReceipts('acc-1', {});
    expect(res.data[0].isPdf).toBe(true);
  });

  it('lists merchants, folding case variants under the commonest spelling', async () => {
    const { service, groupBy } = makeService([], 0, [
      { merchant: 'LIDL', _count: { _all: 1 } },
      { merchant: 'Lidl', _count: { _all: 4 } },
      { merchant: 'Biedronka', _count: { _all: 2 } },
      { merchant: '  ', _count: { _all: 9 } },
    ]);
    const res = await service.listReceiptMerchants('acc-1');
    expect(groupBy.mock.calls[0][0].where).toMatchObject({ accountId: 'acc-1', encryptedPayload: null, receiptImage: { not: null } });
    expect(res).toEqual([{ name: 'Lidl', count: 5 }, { name: 'Biedronka', count: 2 }]);
  });
});
