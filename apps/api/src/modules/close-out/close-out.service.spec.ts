import { BadRequestException } from '@nestjs/common';
import { CloseOutService } from './close-out.service';
import { duplicateGroupKey } from './close-out.util';

const NOW = new Date(2026, 11, 25, 12);
const row = (id: string, over: Record<string, unknown> = {}) => ({
  id, date: new Date(2026, 11, 9), amount: 1, currencyCode: 'PLN', merchant: null, description: 'City card',
  createdAt: new Date('2026-12-09T10:00:00Z'), user: { name: 'Ann' }, ...over,
});

function setup(opts: { rows?: ReturnType<typeof row>[]; kept?: string[]; bills?: unknown[]; found?: number } = {}) {
  const rows = opts.rows ?? [];
  const prisma = {
    account: { findUnique: jest.fn().mockResolvedValue({ monthAnchorDay: null }) },
    expense: {
      count: jest.fn().mockResolvedValue(opts.found ?? 0),
      groupBy: jest.fn().mockResolvedValue(rows.length ? [rows[0]] : []),
      findMany: jest.fn().mockResolvedValue(rows),
    },
    insightNotificationLog: { findMany: jest.fn().mockResolvedValue((opts.kept ?? []).map((dedupKey) => ({ dedupKey }))) },
  };
  const bills = { getChecklist: jest.fn().mockResolvedValue({ items: opts.bills ?? [] }) };
  const ledger = { tryRecord: jest.fn().mockResolvedValue(true) };
  return { prisma, bills, ledger, service: new CloseOutService(prisma as never, bills as never, ledger as never) };
}

describe('CloseOutService', () => {
  it('names the records behind the duplicates count', async () => {
    const { service } = setup({ rows: [row('a'), row('b', { user: { name: 'Bob' } })] });
    const res = await service.getChecklist('acc', 'PLN', NOW);
    expect(res.steps.find((s) => s.key === 'duplicates')?.count).toBe(1);
    expect(res.duplicateGroups).toEqual([
      expect.objectContaining({
        label: 'City card', date: '2026-12-09', amount: 1, currencyCode: 'PLN',
        items: [expect.objectContaining({ expenseId: 'a', authorName: 'Ann' }), expect.objectContaining({ expenseId: 'b', authorName: 'Bob' })],
      }),
    ]);
  });

  it('leaves out a group the user said is not a duplicate', async () => {
    const { service } = setup({ rows: [row('a'), row('b')], kept: [duplicateGroupKey(['a', 'b'])] });
    const res = await service.getChecklist('acc', 'PLN', NOW);
    expect(res).toMatchObject({ duplicateGroups: [], hasWork: false });
  });

  it('takes unpaid recurring bills only, from the bills checklist', async () => {
    const gas = { key: 'rec:1', source: 'recurring', status: 'overdue', label: 'Gas' };
    const { service } = setup({
      bills: [gas, { key: 'rec:2', source: 'recurring', status: 'paid' }, { key: 'sub:1', source: 'subscription', status: 'due' }],
    });
    const res = await service.getChecklist('acc', 'PLN', NOW);
    expect(res.missingRecurring).toEqual([gas]);
    expect(res.steps.find((s) => s.key === 'recurring_missing')?.count).toBe(1);
  });

  it('an end-to-end encrypted account, whose bills cannot be read, has none missing', async () => {
    const { service, bills } = setup();
    bills.getChecklist.mockResolvedValue({ encryptionRestricted: true });
    expect((await service.getChecklist('acc', 'PLN', NOW)).missingRecurring).toEqual([]);
  });

  it('keeps a group only when every record belongs to the account', async () => {
    const ok = setup({ found: 2 });
    await ok.service.keepDuplicates('acc', ['b', 'a']);
    expect(ok.prisma.expense.count).toHaveBeenCalledWith({ where: { id: { in: ['b', 'a'] }, accountId: 'acc', isDeleted: false } });
    expect(ok.ledger.tryRecord).toHaveBeenCalledWith('acc', 'closeout_not_duplicate', duplicateGroupKey(['a', 'b']));

    const foreign = setup({ found: 1 });
    await expect(foreign.service.keepDuplicates('acc', ['a', 'x'])).rejects.toBeInstanceOf(BadRequestException);
    expect(foreign.ledger.tryRecord).not.toHaveBeenCalled();
  });
});
