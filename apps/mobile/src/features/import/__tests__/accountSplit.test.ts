import type { ImportRow, ImportTargetAccount } from '@budget/shared-types';

jest.mock('@/services/api', () => ({ api: { importBankCommit: jest.fn() } }));

import { api } from '@/services/api';
import { assign, isRecordedIn, reselect, rowsElsewhere, samePayee, seedTargets, splitByAccount, targetIn } from '../accountSplit';
import { commitSplitImport } from '../commitImport';
import { seedSelected } from '../previewSelection';

const commit = api.importBankCommit as jest.Mock;
const accounts: ImportTargetAccount[] = [
  { id: 'family', name: 'Family', categories: [] },
  { id: 'house', name: 'House', categories: [] },
];
const row = (idx: number, over: Partial<ImportRow> = {}): ImportRow => ({
  idx, kind: 'expense', date: '2026-12-20', amount: 10, currencyCode: 'PLN', description: 'Castorama',
  externalRef: `r${idx}`, alreadyImported: false, ...over,
});

describe('import split between accounts (ABA-1039)', () => {
  it('starts from the suggestion, with the category of that account', () => {
    const rows = [
      row(0, { suggestedAccountId: 'house', categorySuggestions: { house: 'repairs', family: 'home' } }),
      row(1, { suggestedAccountId: 'gone' }),
      row(2, { kind: 'fx' }),
    ];
    const targets = seedTargets(rows, accounts);
    expect(targets.get(0)).toEqual({ accountId: 'house', categoryId: 'repairs' });
    expect(targets.get(1)).toEqual({ accountId: 'family' });
    expect(targets.has(2)).toBe(false);
    expect(targetIn(rows[0], 'family')).toEqual({ accountId: 'family', categoryId: 'home' });
    expect(seedTargets(rows, []).size).toBe(0);
  });

  it('unticks a line its destination already holds, and ticks it again when moved away', () => {
    const rows = [row(0, { suggestedAccountId: 'house', duplicateAccountIds: ['house'] }), row(1)];
    const before = seedTargets(rows, accounts);
    const selected = seedSelected(rows, before);
    expect([...selected]).toEqual([1]);
    const after = assign(before, [rows[0]], (r) => targetIn(r, 'family'));
    expect([...reselect(selected, [rows[0]], before, after)].sort()).toEqual([0, 1]);
    expect(isRecordedIn(rows[0], 'house')).toBe(true);
  });

  it('a move keeps a row the user unticked by hand unticked', () => {
    const rows = [row(0)];
    const before = seedTargets(rows, accounts);
    const after = assign(before, rows, () => ({ accountId: 'house' }));
    expect(reselect(new Set(), rows, before, after).size).toBe(0);
  });

  it('finds the rows of one payee, without mixing expenses and incomes', () => {
    const rows = [row(0), row(1, { description: ' CASTORAMA ' }), row(2, { kind: 'income' }), row(3, { alreadyImported: true })];
    expect(samePayee(rows, rows[0], new Map()).map((r) => r.idx)).toEqual([0, 1]);
  });

  it('moving a payee or everything back leaves lines recorded elsewhere alone, unless picked one by one', () => {
    const recorded = { suggestedAccountId: 'house', duplicateAccountIds: ['house'] };
    const rows = [row(0, { suggestedAccountId: 'house' }), row(1, recorded)];
    const targets = seedTargets(rows, accounts);
    expect(samePayee(rows, rows[0], targets).map((r) => r.idx)).toEqual([0]);
    expect(samePayee(rows, rows[1], targets).map((r) => r.idx)).toEqual([0, 1]);
    expect(rowsElsewhere(rows, targets, 'family').map((r) => r.idx)).toEqual([0]);
  });

  it('groups rows by account, and keeps an accepted transfer and an exchange in the current one', () => {
    const rows = [row(0), row(1), row(2, { kind: 'fx' })];
    const targets = assign(new Map(), rows.slice(0, 2), () => ({ accountId: 'house', categoryId: 'repairs' }));
    const shares = splitByAccount(rows, targets, new Set([1]), accounts);
    expect(shares.map((s) => [s.accountId, s.rows.map((r) => r.idx)])).toEqual([['family', [1, 2]], ['house', [0]]]);
    expect(shares[1].rows[0].categoryId).toBe('repairs');
    expect(shares[0].rows[0].categoryId).toBeUndefined();
  });
});

describe('commitSplitImport', () => {
  const ok = { createdExpenses: 1, createdIncomes: 0, createdExchanges: 0, skippedDuplicates: 0, parseErrors: 0 };
  const shares = [
    { accountId: 'family', name: 'Family', rows: [row(0)] },
    { accountId: 'house', name: 'House', rows: [row(1)] },
  ];
  beforeEach(() => commit.mockReset().mockResolvedValue(ok));

  it('sends each account its rows under one group, and the statement-wide fields once', async () => {
    const payload = { bankId: 'mbank' as const, markCleared: true, confirmedExpenseIds: ['e'], headerFingerprint: 'f' };
    const res = await commitSplitImport(payload, shares, 'family', 'g', jest.fn());
    expect(commit.mock.calls[0]).toEqual([{ ...payload, importGroupId: 'g', rows: [row(0)] }]);
    expect(commit.mock.calls[1]).toEqual([{ importGroupId: 'g', rows: [row(1)], bankId: 'mbank', markCleared: true }, 'house']);
    expect(res).toMatchObject({ createdExpenses: 2, others: [{ name: 'House', count: 1 }] });
  });

  it('an import into the current account alone is the same request as before', async () => {
    await commitSplitImport({ bankId: 'mbank' }, [shares[0]], 'family', 'g', jest.fn());
    expect(commit.mock.calls).toEqual([[{ bankId: 'mbank', rows: [row(0)] }]]);
  });

  it('reports what was saved before a later account failed', async () => {
    commit.mockResolvedValueOnce(ok).mockRejectedValueOnce(new Error('offline'));
    const done = jest.fn();
    await expect(commitSplitImport({}, shares, 'family', 'g', done)).rejects.toThrow('offline');
    expect(done.mock.calls).toEqual([[[row(0)]]]);
  });
});
