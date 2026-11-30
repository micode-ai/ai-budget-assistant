import { AiReceiptToolsService } from './ai-receipt-tools.service';

function build(opts: { tier?: number; matches?: any[]; anyReceipt?: boolean } = {}) {
  const prisma = {
    account: { findFirst: jest.fn().mockResolvedValue({ encryptionTier: opts.tier ?? 0 }) },
    expense: {
      findMany: jest.fn().mockResolvedValue(opts.matches ?? []),
      findFirst: jest.fn().mockResolvedValue(opts.anyReceipt ? { id: 'x' } : null),
    },
  };
  return { svc: new AiReceiptToolsService(prisma as any), prisma };
}

const row = (id: string, parts = 0) => ({
  id,
  merchant: 'Biedronka',
  description: 'Groceries',
  amount: { toString: () => '54.2' } as any,
  currencyCode: 'PLN',
  date: new Date('2026-11-28T00:00:00.000Z'),
  receiptMimeType: 'image/jpeg',
  _count: { receiptParts: parts },
});

describe('AiReceiptToolsService.executeShowReceipt', () => {
  it('returns the newest match with an attachment for its server id', async () => {
    const { svc } = build({ matches: [row('e1', 2), row('e2')] });
    const r = await svc.executeShowReceipt({ keyword: 'Biedronka' }, 'acc');
    expect(r.success).toBe(true);
    const d = r.data as any;
    expect(d.found).toBe(true);
    expect(d.attachment).toEqual({ kind: 'receipt', expenseId: 'e1' });
    expect(d.partCount).toBe(3);
    expect(d.otherMatches).toBe(1);
    expect(d.date).toBe('2026-11-28');
    expect(d.amount).toBe(54.2);
  });

  it('scopes the query to the account, live rows with a receipt, and the filters', async () => {
    const { svc, prisma } = build({ matches: [row('e1')] });
    await svc.executeShowReceipt({ keyword: 'Lidl', date: '2026-11-28', amount: 54.2 }, 'acc');
    const where = prisma.expense.findMany.mock.calls[0][0].where;
    expect(where.accountId).toBe('acc');
    expect(where.isDeleted).toBe(false);
    expect(where.receiptImage).toEqual({ not: null });
    expect(where.date).toEqual(new Date('2026-11-28T00:00:00.000Z'));
    expect(Number(where.amount.gte)).toBeCloseTo(54.195);
    expect(Number(where.amount.lte)).toBeCloseTo(54.205);
    expect(JSON.stringify(where.AND)).toContain('Lidl');
  });

  it('ignores malformed dates instead of filtering on them', async () => {
    const { svc, prisma } = build({ matches: [row('e1')] });
    await svc.executeShowReceipt({ date: 'yesterday' }, 'acc');
    expect(prisma.expense.findMany.mock.calls[0][0].where.date).toBeUndefined();
  });

  it('refuses on an encrypted account without reading expenses', async () => {
    const { svc, prisma } = build({ tier: 1, matches: [row('e1')] });
    const r = await svc.executeShowReceipt({}, 'acc');
    expect((r.data as any)).toMatchObject({ found: false, reason: 'encrypted' });
    expect((r.data as any).attachment).toBeUndefined();
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });

  it('tells no_match from no_receipts', async () => {
    expect(((await build({ anyReceipt: true }).svc.executeShowReceipt({ keyword: 'zzz' }, 'acc')).data as any).reason).toBe('no_match');
    expect(((await build({ anyReceipt: false }).svc.executeShowReceipt({}, 'acc')).data as any).reason).toBe('no_receipts');
  });
});
