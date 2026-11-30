import { ExpensesService } from './expenses.service';

function makeService(rows: any[] = [], total = 0) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const count = jest.fn().mockResolvedValue(total);
  const prisma: any = { expense: { findMany, count } };
  const service = new (ExpensesService as any)(prisma);
  return { service: service as ExpensesService, findMany, count };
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
    expect(where.date.lte).toEqual(new Date('2026-02-01'));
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
});
