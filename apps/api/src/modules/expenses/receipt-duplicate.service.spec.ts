import { createHash } from 'crypto';
import { ReceiptDuplicateService, pickLikelyDuplicate, receiptFingerprint, receiptMergeCandidate } from './receipt-duplicate.service';

const row = (over: Partial<Record<string, unknown>> = {}) => ({
  id: 'srv-1',
  clientId: 'cli-1',
  merchant: 'Biedronka',
  description: 'Groceries',
  amount: '40.85',
  currencyCode: 'PLN',
  date: new Date('2026-09-25T12:00:00.000Z'),
  ...over,
});

describe('receiptFingerprint', () => {
  it('hashes the base64 TEXT with whitespace removed — the device computes the same', () => {
    const expected = createHash('sha256').update('QUJDRA==').digest('hex');
    expect(receiptFingerprint('QUJD\nRA==')).toBe(expected);
    expect(receiptFingerprint('QUJDRA==')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('pickLikelyDuplicate', () => {
  it('matches on the payee label, case- and space-insensitively', () => {
    const m = pickLikelyDuplicate({ merchant: '  biedronka ' }, [row() as any]);
    expect(m).toMatchObject({ kind: 'likely', expenseId: 'srv-1', amount: 40.85 });
  });

  it('does not match an unidentifiable receipt against an unidentifiable row', () => {
    expect(pickLikelyDuplicate({ merchant: '', description: '' }, [row({ merchant: null, description: null }) as any])).toBeNull();
  });

  it('does not match a different payee', () => {
    expect(pickLikelyDuplicate({ merchant: 'Lidl' }, [row() as any])).toBeNull();
  });

  it("reports the saved row's source", () => {
    const m = pickLikelyDuplicate({ merchant: 'Biedronka' }, [row({ source: 'import' }) as any]);
    expect(m).toMatchObject({ source: 'import' });
    expect(m?.amountOnly).toBeUndefined();
  });

  it('matches a bank push loosely, the way the bank spells the shop', () => {
    const m = pickLikelyDuplicate({ merchant: 'Żabka' }, [row({ merchant: 'ZABKA Z5712 WARSZAWA', source: 'notification' }) as any]);
    expect(m).toMatchObject({ expenseId: 'srv-1', source: 'notification' });
    expect(m?.amountOnly).toBeUndefined();
  });

  it('accepts a single bank row on amount alone, flagged amountOnly', () => {
    const m = pickLikelyDuplicate({ merchant: 'Jeronimo Martins Polska' }, [row({ merchant: 'BIEDRONKA 123', source: 'import' }) as any]);
    expect(m).toMatchObject({ expenseId: 'srv-1', amountOnly: true });
  });

  it('matches a bot text row loosely too', () => {
    const m = pickLikelyDuplicate({ merchant: 'Netto nr 541' }, [row({ merchant: null, description: 'netto', source: 'telegram' }) as any]);
    expect(m).toMatchObject({ source: 'telegram' });
  });

  it('matches a hand-entered row loosely, never flagged amountOnly (ABA-743)', () => {
    const m = pickLikelyDuplicate({ merchant: 'Netto nr 541' }, [row({ merchant: null, description: 'Netto', source: 'manual' }) as any]);
    expect(m).toMatchObject({ expenseId: 'srv-1', source: 'manual' });
    expect(m?.amountOnly).toBeUndefined();
  });

  it('never pairs a receipt without items with a manual row on amount alone, nor with two bank rows', () => {
    expect(pickLikelyDuplicate({ merchant: 'Lidl' }, [row({ source: 'manual' }) as any])).toBeNull();
    expect(
      pickLikelyDuplicate({ merchant: 'Lidl' }, [
        row({ id: 'a', merchant: 'ORLEN', source: 'import' }) as any,
        row({ id: 'b', merchant: 'SHELL', source: 'notification' }) as any,
      ]),
    ).toBeNull();
  });

  describe('a hand-entered row from another shop (ABA-1074)', () => {
    const receipt = { merchant: 'Seller', receiptItems: [{ description: 'Sink' }] };
    const typed = (over = {}) => row({ merchant: 'Marketplace', source: 'manual', ...over }) as any;

    it('is offered to an itemised receipt when the amount has cents', () => {
      const m = pickLikelyDuplicate(receipt, [typed()]);
      expect(m).toMatchObject({ expenseId: 'srv-1', source: 'manual', amountOnly: true });
      expect(receiptMergeCandidate(m)).toMatchObject({ id: 'srv-1' });
    });

    it('is not offered for a round amount, or when two rows fit', () => {
      expect(pickLikelyDuplicate(receipt, [typed({ amount: '50.00' })])).toBeNull();
      expect(pickLikelyDuplicate(receipt, [typed({ id: 'a' }), typed({ id: 'b' })])).toBeNull();
      expect(pickLikelyDuplicate(receipt, [typed({ id: 'a' }), row({ id: 'b', merchant: 'X', source: 'ocr', items: [] }) as any])).toBeNull();
    });

    it('gives way to a single bank row, and an API row is never offered', () => {
      const bank = row({ id: 'b', merchant: 'ORLEN', source: 'import' }) as any;
      expect(pickLikelyDuplicate(receipt, [typed(), bank])).toMatchObject({ expenseId: 'b' });
      expect(pickLikelyDuplicate(receipt, [typed({ source: 'api' })])).toBeNull();
    });
  });

  describe('a saved scan without line items (ABA-1073)', () => {
    const items = [{ description: 'Vitamins' }];
    const bare = (over = {}) => row({ merchant: 'Marketplace', source: 'ocr', items: [], ...over }) as any;

    it('is offered to an itemised receipt from another shop, on amount alone', () => {
      const m = pickLikelyDuplicate({ merchant: 'Seller', receiptItems: items }, [bare()]);
      expect(m).toMatchObject({ expenseId: 'srv-1', withoutItems: true, amountOnly: true });
      expect(receiptMergeCandidate(m)).toMatchObject({ id: 'srv-1' });
    });

    it('matches on the payee without the amount-only caution', () => {
      const m = pickLikelyDuplicate({ merchant: 'Marketplace 12', receiptItems: items }, [bare()]);
      expect(m?.withoutItems).toBe(true);
      expect(m?.amountOnly).toBeUndefined();
    });

    it('is not offered when it has items, they are unknown, the new receipt has none, or two fit', () => {
      const receipt = { merchant: 'Seller', receiptItems: items };
      expect(pickLikelyDuplicate(receipt, [bare({ items: [{ id: 'i' }] })])).toBeNull();
      expect(pickLikelyDuplicate(receipt, [bare({ items: undefined })])).toBeNull();
      expect(pickLikelyDuplicate({ merchant: 'Seller', receiptItems: [] }, [bare()])).toBeNull();
      expect(pickLikelyDuplicate(receipt, [bare({ id: 'a' }), bare({ id: 'b' })])).toBeNull();
    });

    it('gives way to a single bank row', () => {
      const m = pickLikelyDuplicate({ merchant: 'Seller', receiptItems: items }, [
        bare({ id: 'a' }),
        row({ id: 'b', merchant: 'ORLEN', source: 'import' }) as any,
      ]);
      expect(m).toMatchObject({ expenseId: 'b', amountOnly: true });
    });
  });
});

describe('ReceiptDuplicateService', () => {
  const makePrisma = () => ({
    expense: { findFirst: jest.fn(), findMany: jest.fn() },
  });

  it('finds an exact re-upload by fingerprint, scoped to the account and live rows', async () => {
    const prisma = makePrisma();
    prisma.expense.findFirst.mockResolvedValue(row());
    const service = new ReceiptDuplicateService(prisma as any);
    const fp = 'a'.repeat(64);

    const m = await service.findByFingerprint('acc-1', fp);

    expect(m).toMatchObject({ kind: 'exact', expenseId: 'srv-1', clientId: 'cli-1', date: '2026-09-25T12:00:00.000Z' });
    expect(prisma.expense.findFirst.mock.calls[0][0].where).toEqual({
      accountId: 'acc-1',
      isDeleted: false,
      receiptFingerprint: fp,
    });
  });

  it('never queries with a malformed fingerprint', async () => {
    const prisma = makePrisma();
    const service = new ReceiptDuplicateService(prisma as any);
    expect(await service.findByFingerprint('acc-1', 'not-a-hash')).toBeNull();
    expect(await service.findByFingerprint('acc-1', '')).toBeNull();
    expect(prisma.expense.findFirst).not.toHaveBeenCalled();
  });

  it('degrades to "no duplicate" when the lookup fails', async () => {
    const prisma = makePrisma();
    prisma.expense.findFirst.mockRejectedValue(new Error('db down'));
    prisma.expense.findMany.mockRejectedValue(new Error('db down'));
    const service = new ReceiptDuplicateService(prisma as any);
    expect(await service.findByFingerprint('acc-1', 'b'.repeat(64))).toBeNull();
    expect(
      await service.findLikely('acc-1', { merchant: 'X', amount: 1, currencyCode: 'PLN', date: '2026-09-25' }),
    ).toBeNull();
  });

  it('looks for a likely duplicate by amount, currency and ±1 day', async () => {
    const prisma = makePrisma();
    prisma.expense.findMany.mockResolvedValue([row()]);
    const service = new ReceiptDuplicateService(prisma as any);

    const m = await service.findLikely('acc-1', {
      merchant: 'Biedronka',
      amount: 40.85,
      currencyCode: 'PLN',
      date: '2026-09-25',
    });

    expect(m).toMatchObject({ kind: 'likely', expenseId: 'srv-1' });
    const where = prisma.expense.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ accountId: 'acc-1', isDeleted: false, amount: 40.85, currencyCode: 'PLN' });
    expect(where.date.lte.getTime() - where.date.gte.getTime()).toBe(2 * 24 * 60 * 60 * 1000);
  });

  it('skips the likely check without a date or a positive amount', async () => {
    const prisma = makePrisma();
    const service = new ReceiptDuplicateService(prisma as any);
    expect(await service.findLikely('acc-1', { merchant: 'X', amount: 10, currencyCode: 'PLN', date: null })).toBeNull();
    expect(await service.findLikely('acc-1', { merchant: 'X', amount: 0, currencyCode: 'PLN', date: '2026-09-25' })).toBeNull();
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });
});

describe('receiptMergeCandidate (ABA-744)', () => {
  const m = { kind: 'likely' as const, expenseId: 'e1', clientId: 'c1', merchant: null, description: 'Netto', amount: 8.58, currencyCode: 'PLN', date: '2026-11-10T12:00:00.000Z' };

  it('offers a bank or user-entered row, named for the bot', () => {
    for (const source of ['notification', 'import', 'manual', 'voice', 'telegram', 'whatsapp', 'slack'] as const) {
      expect(receiptMergeCandidate({ ...m, source })).toEqual({ id: 'e1', what: 'Netto, 8.58 PLN, 2026-11-10' });
    }
  });

  it('never offers an exact re-upload, another receipt or an API row', () => {
    expect(receiptMergeCandidate({ ...m, kind: 'exact', source: 'manual' })).toBeUndefined();
    expect(receiptMergeCandidate({ ...m, source: 'ocr' })).toBeUndefined();
    expect(receiptMergeCandidate({ ...m, source: 'api' as any })).toBeUndefined();
    expect(receiptMergeCandidate(null)).toBeUndefined();
  });
});
