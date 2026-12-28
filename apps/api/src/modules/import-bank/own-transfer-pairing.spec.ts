import { matchOwnTransfers, hasOwnTransferKeyword, type MatcherRow, type MatcherCandidate } from './own-transfer-matcher.util';
import { OwnTransferPairingService } from './own-transfer-pairing.service';
import { ImportBatchesService } from '../import-batches/import-batches.service';

const row = (o: Partial<MatcherRow> = {}): MatcherRow => ({
  idx: 0, kind: 'expense', date: '2026-11-10', amount: 500, currencyCode: 'PLN',
  description: 'Przelew', alreadyImported: false, ...o,
});
const cand = (o: Partial<MatcherCandidate> = {}): MatcherCandidate => ({
  id: 'c1', kind: 'income', accountId: 'B', accountName: 'Savings',
  date: new Date('2026-11-10'), amount: 500, currencyCode: 'PLN', description: 'Wpłata', ...o,
});

describe('matchOwnTransfers', () => {
  it('pairs opposite sign, same amount and currency, same day, as high confidence', () => {
    const [s] = matchOwnTransfers([row()], [cand()]);
    expect(s).toMatchObject({ rowIdx: 0, direction: 'out', confidence: 'high', keywordMatch: false });
    expect(s.counterpart).toMatchObject({ id: 'c1', accountId: 'B', kind: 'income' });
  });

  it('pairs within 3 days (medium) but not at 4', () => {
    expect(matchOwnTransfers([row()], [cand({ date: new Date('2026-11-13') })])[0].confidence).toBe('medium');
    expect(matchOwnTransfers([row()], [cand({ date: new Date('2026-11-14') })])).toEqual([]);
  });

  it('never pairs same sign, other currency, other amount or an already imported row', () => {
    expect(matchOwnTransfers([row()], [cand({ kind: 'expense' })])).toEqual([]);
    expect(matchOwnTransfers([row()], [cand({ currencyCode: 'EUR' })])).toEqual([]);
    expect(matchOwnTransfers([row()], [cand({ amount: 500.01 })])).toEqual([]);
    expect(matchOwnTransfers([row({ alreadyImported: true })], [cand()])).toEqual([]);
  });

  it('an income row pairs with an expense counterpart (direction in)', () => {
    const [s] = matchOwnTransfers([row({ kind: 'income' })], [cand({ kind: 'expense' })]);
    expect(s.direction).toBe('in');
  });

  it('is one-to-one and prefers the closest date', () => {
    const out = matchOwnTransfers(
      [row({ idx: 0 }), row({ idx: 1 })],
      [cand({ id: 'near', date: new Date('2026-11-10') }), cand({ id: 'far', date: new Date('2026-11-12') })],
    );
    expect(out).toHaveLength(2);
    expect(out.find((s) => s.rowIdx === 0)!.counterpart.id).toBe('near');
    expect(new Set(out.map((s) => s.counterpart.id)).size).toBe(2);
  });

  it('a keyword raises confidence but is never required', () => {
    const far = { date: new Date('2026-11-12') };
    expect(matchOwnTransfers([row({ description: 'Przelew własny' })], [cand(far)])[0])
      .toMatchObject({ confidence: 'high', keywordMatch: true });
    expect(matchOwnTransfers([row()], [cand(far)])[0].keywordMatch).toBe(false);
    expect(hasOwnTransferKeyword('Transfer to OWN ACCOUNT')).toBe(true);
  });
});

describe('OwnTransferPairingService.applyPairs', () => {
  const ctx = { accountId: 'A', userId: 'u1', batchId: 'batch1' };
  const make = () => {
    const tx: any = {
      accountTransfer: { create: jest.fn().mockResolvedValue({}) },
      expense: { update: jest.fn().mockResolvedValue({}) },
      income: { update: jest.fn().mockResolvedValue({}) },
    };
    return { tx, svc: new OwnTransferPairingService({} as any) };
  };
  const importRow = (o: any = {}) => ({ ...row(), externalRef: 'x', ...o }) as any;

  it('creates one transfer, soft-deletes the counterpart and consumes the row', async () => {
    const { tx, svc } = make();
    const r = await svc.applyPairs(tx, ctx, [importRow()], [{ rowIdx: 0, counterpartId: 'c1' }], [cand()]);
    expect(r).toMatchObject({ created: 1, skipped: 0 });
    expect(r.consumedRowIdx.has(0)).toBe(true);
    const data = tx.accountTransfer.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      fromAccountId: 'A', toAccountId: 'B', fromAmount: 500, toAmount: 500,
      exchangeRate: 1, countAsIncome: false, importBatchId: 'batch1',
      supersededRows: [{ kind: 'income', id: 'c1' }],
    });
    const upd = tx.income.update.mock.calls[0][0];
    expect(upd.where).toEqual({ id: 'c1' });
    expect(upd.data.isDeleted).toBe(true);
    expect(upd.data).not.toHaveProperty('externalRef');
    expect(tx.expense.update).not.toHaveBeenCalled();
  });

  it('an incoming row makes the transfer run from the counterpart account to the current one', async () => {
    const { tx, svc } = make();
    await svc.applyPairs(
      tx, ctx, [importRow({ kind: 'income' })], [{ rowIdx: 0, counterpartId: 'c1' }], [cand({ kind: 'expense' })],
    );
    expect(tx.accountTransfer.create.mock.calls[0][0].data).toMatchObject({ fromAccountId: 'B', toAccountId: 'A' });
    expect(tx.expense.update).toHaveBeenCalled();
  });

  it('skips a pair the server cannot validate and writes nothing', async () => {
    const { tx, svc } = make();
    const bad = [
      { rowIdx: 0, counterpartId: 'unknown' },
      { rowIdx: 9, counterpartId: 'c1' },
    ];
    const r = await svc.applyPairs(tx, ctx, [importRow()], bad, [cand()]);
    expect(r).toMatchObject({ created: 0, skipped: 2 });
    expect(tx.accountTransfer.create).not.toHaveBeenCalled();
  });

  it('uses a counterpart only once even if the client sends it twice', async () => {
    const { tx, svc } = make();
    const r = await svc.applyPairs(
      tx, ctx, [importRow({ idx: 0 }), importRow({ idx: 1 })],
      [{ rowIdx: 0, counterpartId: 'c1' }, { rowIdx: 1, counterpartId: 'c1' }], [cand()],
    );
    expect(r).toMatchObject({ created: 1, skipped: 1 });
  });

  it('does nothing without pairs', async () => {
    const { tx, svc } = make();
    expect(await svc.applyPairs(tx, ctx, [importRow()], undefined, [])).toMatchObject({ created: 0, skipped: 0 });
  });
});

describe('OwnTransferPairingService.findSuggestions', () => {
  it('returns nothing for a viewer', async () => {
    const prisma: any = { accountMember: { findUnique: jest.fn().mockResolvedValue({ role: 'viewer' }) } };
    const svc = new OwnTransferPairingService(prisma);
    expect(await svc.findSuggestions('A', 'u', [importRowLike()])).toEqual([]);
  });

  it('pairs a preview row with a saved imported row in another account', async () => {
    const prisma: any = {
      accountMember: {
        findUnique: jest.fn().mockResolvedValue({ role: 'owner' }),
        findMany: jest.fn().mockResolvedValue([{ accountId: 'B', account: { name: 'Savings' } }]),
      },
      expense: { findMany: jest.fn().mockResolvedValue([]) },
      income: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'i1', accountId: 'B', date: new Date('2026-11-11'), amount: 500, currencyCode: 'PLN', description: 'x' },
        ]),
      },
    };
    const out = await new OwnTransferPairingService(prisma).findSuggestions('A', 'u', [importRowLike()]);
    expect(out).toHaveLength(1);
    expect(out[0].counterpart.accountName).toBe('Savings');
    // Only imported, live, non-debt rows may be a counterpart.
    const where = prisma.income.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ isDeleted: false, isDebt: false, importBatchId: { not: null } });
  });

  function importRowLike() {
    return { ...row(), externalRef: 'x' } as any;
  }
});

describe('ImportBatchesService.rollback with paired transfers', () => {
  it('soft-deletes the transfer and restores the superseded rows of committed batches', async () => {
    const upd = () => jest.fn().mockResolvedValue({ count: 1 });
    const prisma: any = {
      importBatch: {
        findFirst: jest.fn().mockResolvedValue({ id: 'b', status: 'committed', importedAt: new Date() }),
        update: jest.fn(),
      },
      accountTransfer: {
        findMany: jest.fn().mockResolvedValue([{ id: 't', supersededRows: [{ kind: 'income', id: 'i1' }] }]),
        updateMany: upd(),
      },
      expense: { updateMany: upd() },
      income: { updateMany: upd() },
      currencyExchange: { updateMany: upd() },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    const res = await new ImportBatchesService(prisma).rollback('A', 'b');
    expect(prisma.accountTransfer.updateMany.mock.calls[0][0]).toMatchObject({
      where: { importBatchId: 'b' }, data: { isDeleted: true },
    });
    const restore = prisma.income.updateMany.mock.calls.find((c: any) => c[0].where.id)![0];
    expect(restore).toMatchObject({
      where: {
        id: { in: ['i1'] },
        OR: [{ importBatchId: null }, { importBatchId: { not: expect.any(String) }, importBatch: { status: 'committed' } }],
      },
      data: { isDeleted: false },
    });
    expect(res.rolledBack).toBe(4);
  });
});
