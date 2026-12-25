import { ConflictException, NotFoundException } from '@nestjs/common';
import { IncomeVaultService, INCOME_EXPORT_MAX_BYTES } from './income-vault.service';

const row = (over: any = {}) => ({
  id: 'd1',
  name: 'invoice.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 10,
  income: {
    id: 'i1',
    date: new Date('2025-06-30T00:00:00Z'),
    description: 'Client',
    amount: 100,
    currencyCode: 'EUR',
    encryptedPayload: null,
    category: { name: 'Sales' },
    ...over,
  },
});

function make(rows: any[] = [], count = 0) {
  const prisma: any = {
    incomeDocument: {
      findMany: jest.fn().mockResolvedValue(rows),
      count: jest.fn().mockResolvedValue(count),
      findFirst: jest.fn().mockResolvedValue({ data: Buffer.from('x') }),
    },
  };
  return { svc: new IncomeVaultService(prisma), prisma };
}

describe('IncomeVaultService', () => {
  it('lists only the caller\'s incomes in the account, without bytes', async () => {
    const { svc, prisma } = make([row()], 1);
    const res = await svc.list('acc', 'me', { endDate: '2025-12-31' });
    const args = prisma.incomeDocument.findMany.mock.calls[0][0];
    expect(args.where.income).toEqual({ accountId: 'acc', userId: 'me', isDeleted: false, date: { lte: new Date('2025-12-31') } });
    expect(args.select.data).toBeUndefined();
    expect(res.data[0]).toMatchObject({ documentId: 'd1', incomeId: 'i1', amount: 100, category: 'Sales' });
  });

  it('keeps the author restriction under a text search, and hides encrypted fields', async () => {
    const { svc, prisma } = make([row({ encryptedPayload: 'x' })], 1);
    const res = await svc.list('acc', 'me', { search: 'cli' });
    const where = prisma.incomeDocument.findMany.mock.calls[0][0].where;
    expect(where.income).toMatchObject({ userId: 'me', encryptedPayload: null });
    expect(where.OR).toHaveLength(2);
    expect(res.data[0]).toMatchObject({ encrypted: true, description: null, amount: 0 });
  });

  it('turns an empty plan into 404, or 409 when only encrypted files match', async () => {
    const empty = make();
    const plan = await empty.svc.plan('a', 'u', {});
    expect(() => empty.svc.assertNotEmpty(plan)).toThrow(NotFoundException);
    expect(() => empty.svc.assertNotEmpty({ ...plan, skippedEncrypted: 2 })).toThrow(ConflictException);
  });

  it('stops at the byte cap without loading the file', async () => {
    const { svc, prisma } = make([{ ...row(), sizeBytes: INCOME_EXPORT_MAX_BYTES + 1 }]);
    const plan = await svc.plan('a', 'u', {});
    expect(plan.truncated).toBe(true);
    const zip = { addFile: jest.fn() } as any;
    await expect(svc.write(zip, 'a', 'u', plan)).resolves.toEqual({ bytes: 0, incomplete: true });
    expect(prisma.incomeDocument.findFirst).not.toHaveBeenCalled();
  });
});
