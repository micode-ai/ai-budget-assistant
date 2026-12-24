import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ExpenseReceiptsService } from './expense-receipts.service';

const b64 = (s: string) => Buffer.from(s).toString('base64');

function makeService(rows: any[] = [], total = 0, groups: any[] = []) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const count = jest.fn().mockResolvedValue(total);
  const groupBy = jest.fn().mockResolvedValue(groups);
  const prisma: any = { expense: { findMany, count, groupBy } };
  const service = new ExpenseReceiptsService(prisma);
  return { service, findMany, count, groupBy };
}

describe('ExpenseReceiptsService.listReceipts', () => {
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

/** `found` is the row `expense.findFirst` resolves to; null models another account's expense. */
function makePartsService(opts: { found?: any } = {}) {
  const parts = {
    deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    createMany: jest.fn().mockResolvedValue({ count: 0 }),
  };
  const tx: any = {
    expense: {
      findFirst: jest.fn().mockResolvedValue(opts.found === undefined ? { id: 'e-1' } : opts.found),
      update: jest.fn().mockResolvedValue({ id: 'e-1' }),
    },
    expenseReceiptPart: parts,
  };
  const prisma: any = { ...tx, $transaction: jest.fn(async (cb: any) => cb(tx)) };
  return { service: new ExpenseReceiptsService(prisma), prisma, tx, parts };
}

// Long receipt (several photos): part 1 lives on `Expense.receiptImage`, parts 2..N in
// `expense_receipt_parts`. `create()`'s side of the contract: expenses.service.receipt-parts.spec.ts.
describe('ExpenseReceiptsService — receipt parts', () => {
  it('GET receipt-parts returns all in order, part 1 first; resolves by id or clientId within the account', async () => {
    const { service, prisma } = makePartsService({
      found: {
        id: 'e-1',
        receiptImage: Buffer.from('p1'),
        receiptMimeType: null,
        receiptParts: [
          { index: 2, image: Buffer.from('p2'), mimeType: 'image/jpeg' },
          { index: 3, image: Buffer.from('p3'), mimeType: 'image/png' },
        ],
      },
    });
    const out = await service.getReceiptParts('a1', 'local-1');
    expect(out).toEqual([
      { index: 1, imageBase64: b64('p1'), mimeType: 'image/jpeg' },
      { index: 2, imageBase64: b64('p2'), mimeType: 'image/jpeg' },
      { index: 3, imageBase64: b64('p3'), mimeType: 'image/png' },
    ]);
    const args = prisma.expense.findFirst.mock.calls[0][0];
    expect(args.where).toEqual({ accountId: 'a1', isDeleted: false, OR: [{ id: 'local-1' }, { clientId: 'local-1' }] });
    expect(args.select.receiptParts.orderBy).toEqual({ index: 'asc' });
  });

  it('GET receipt-parts: no receipt → []; foreign account → 404', async () => {
    const empty = makePartsService({ found: { id: 'e-1', receiptImage: null, receiptMimeType: null, receiptParts: [] } });
    await expect(empty.service.getReceiptParts('a1', 'e-1')).resolves.toEqual([]);
    const foreign = makePartsService({ found: null });
    await expect(foreign.service.getReceiptParts('other-account', 'e-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('GET receipt-parts from=2: parts only, never selects receiptImage, scoped to the account; [] for a single photo', async () => {
    const { service, prisma } = makePartsService({
      found: { id: 'e-1', receiptParts: [{ index: 2, image: Buffer.from('p2'), mimeType: 'image/png' }] },
    });
    await expect(service.getReceiptParts('a1', 'local-1', 2)).resolves.toEqual([
      { index: 2, imageBase64: b64('p2'), mimeType: 'image/png' },
    ]);
    const args = prisma.expense.findFirst.mock.calls[0][0];
    expect(args.select.receiptImage).toBeUndefined();
    expect(args.select.receiptParts.where).toEqual({ index: { gte: 2 } });
    expect(args.where).toEqual({ accountId: 'a1', isDeleted: false, OR: [{ id: 'local-1' }, { clientId: 'local-1' }] });
    const single = makePartsService({ found: { id: 'e-1', receiptParts: [] } });
    await expect(single.service.getReceiptParts('a1', 'e-1', 2)).resolves.toEqual([]);
    const foreign = makePartsService({ found: null });
    await expect(foreign.service.getReceiptParts('x', 'e-1', 2)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('PUT replaces parts atomically: part 1 on the row, the rest re-created, all in one $transaction', async () => {
    const { service, prisma, tx, parts } = makePartsService({ found: { id: 'server-pk' } });
    await service.saveReceiptParts('a1', 'local-1', [
      { imageBase64: b64('n1'), mimeType: 'image/jpeg' },
      { imageBase64: b64('n2'), mimeType: 'image/webp' },
    ]);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const upd = tx.expense.update.mock.calls[0][0];
    expect(upd.where).toEqual({ id: 'server-pk' });
    expect(Buffer.from(upd.data.receiptImage).toString()).toBe('n1');
    expect(upd.data.receiptMimeType).toBe('image/jpeg');
    expect(parts.deleteMany).toHaveBeenCalledWith({ where: { expenseId: 'server-pk' } });
    expect(parts.createMany.mock.calls[0][0].data).toEqual([
      expect.objectContaining({ expenseId: 'server-pk', index: 2, mimeType: 'image/webp' }),
    ]);
  });

  it('PUT with a single part clears parts 2..N; zero or five parts → 400; foreign → 404', async () => {
    const one = makePartsService({ found: { id: 'e-1' } });
    await one.service.saveReceiptParts('a1', 'e-1', [{ imageBase64: b64('n1'), mimeType: 'image/jpeg' }]);
    expect(one.parts.deleteMany).toHaveBeenCalled();
    expect(one.parts.createMany).not.toHaveBeenCalled();

    const p = { imageBase64: b64('x'), mimeType: 'image/jpeg' };
    await expect(makePartsService().service.saveReceiptParts('a1', 'e-1', [])).rejects.toBeInstanceOf(BadRequestException);
    await expect(makePartsService().service.saveReceiptParts('a1', 'e-1', [p, p, p, p, p])).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(makePartsService({ found: null }).service.saveReceiptParts('a1', 'e-1', [p])).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('delete receipt image removes parts, in the same transaction', async () => {
    const { service, prisma, tx, parts } = makePartsService({ found: { id: 'server-pk' } });
    await service.deleteReceiptImage('a1', 'local-1');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.expense.update.mock.calls[0][0].data).toEqual(expect.objectContaining({ receiptImage: null }));
    expect(parts.deleteMany).toHaveBeenCalledWith({ where: { expenseId: 'server-pk' } });
  });

  it('replacing the receipt image (PUT receipt-image) removes parts too', async () => {
    const { service, tx, parts } = makePartsService({ found: { id: 'server-pk' } });
    await service.saveReceiptImage('a1', 'local-1', b64('new'), 'image/png');
    expect(tx.expense.update.mock.calls[0][0].where).toEqual({ id: 'server-pk' });
    expect(parts.deleteMany).toHaveBeenCalledWith({ where: { expenseId: 'server-pk' } });
  });
});
