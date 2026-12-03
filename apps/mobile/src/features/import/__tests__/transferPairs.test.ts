import type { ImportRow, OwnTransferSuggestion } from '@budget/shared-types';
import {
  buildTransferPairs,
  effectiveAcceptedRowIdxs,
  seedAcceptedTransfers,
  setTransferAccepted,
  summarizeImportSelection,
} from '../transferPairs';

const row = (over: Partial<ImportRow> = {}): ImportRow => ({
  idx: 0,
  kind: 'expense',
  date: '2026-11-01',
  amount: 100,
  currencyCode: 'PLN',
  description: 'Row',
  externalRef: 'ref',
  alreadyImported: false,
  ...over,
});

const suggestion = (over: Partial<OwnTransferSuggestion> = {}): OwnTransferSuggestion => ({
  rowIdx: 0,
  counterpart: {
    id: 'cp-0',
    kind: 'income',
    accountId: 'acc-2',
    accountName: 'Savings',
    date: '2026-11-01',
    description: 'Przelew własny',
  },
  amount: 100,
  currencyCode: 'PLN',
  direction: 'out',
  confidence: 'high',
  keywordMatch: true,
  ...over,
});

describe('seedAcceptedTransfers', () => {
  it('pre-accepts high confidence and leaves medium for the user', () => {
    const rows = [row({ idx: 1 }), row({ idx: 2 })];
    const s = [suggestion({ rowIdx: 1 }), suggestion({ rowIdx: 2, confidence: 'medium' })];
    expect([...seedAcceptedTransfers(s, rows)]).toEqual([1]);
  });

  it('never pre-accepts a row that was already imported', () => {
    const rows = [row({ idx: 1, alreadyImported: true })];
    expect(seedAcceptedTransfers([suggestion({ rowIdx: 1 })], rows).size).toBe(0);
  });

  it('returns an empty set for no suggestions', () => {
    expect(seedAcceptedTransfers([], [row()]).size).toBe(0);
  });
});

describe('buildTransferPairs', () => {
  const s = [
    suggestion({ rowIdx: 1, counterpart: { ...suggestion().counterpart, id: 'cp-1' } }),
    suggestion({ rowIdx: 2, counterpart: { ...suggestion().counterpart, id: 'cp-2' } }),
  ];

  it('sends rowIdx + counterpartId for accepted, selected rows', () => {
    expect(buildTransferPairs(s, new Set([1, 2]), new Set([1, 2, 3]))).toEqual([
      { rowIdx: 1, counterpartId: 'cp-1' },
      { rowIdx: 2, counterpartId: 'cp-2' },
    ]);
  });

  it('drops a pair whose row is deselected', () => {
    expect(buildTransferPairs(s, new Set([1, 2]), new Set([2]))).toEqual([{ rowIdx: 2, counterpartId: 'cp-2' }]);
  });

  it('drops an ignored suggestion', () => {
    expect(buildTransferPairs(s, new Set([2]), new Set([1, 2]))).toEqual([{ rowIdx: 2, counterpartId: 'cp-2' }]);
  });

  it('is undefined when nothing is accepted, leaving the commit payload unchanged', () => {
    expect(buildTransferPairs(s, new Set(), new Set([1, 2]))).toBeUndefined();
    expect(buildTransferPairs([], new Set([1]), new Set([1]))).toBeUndefined();
  });

  it('never sends two pairs for one row', () => {
    const dup = [...s, suggestion({ rowIdx: 1, counterpart: { ...suggestion().counterpart, id: 'cp-x' } })];
    expect(buildTransferPairs(dup, new Set([1]), new Set([1]))).toEqual([{ rowIdx: 1, counterpartId: 'cp-1' }]);
  });
});

describe('effectiveAcceptedRowIdxs', () => {
  it('is the intersection of accepted and selected, limited to suggested rows', () => {
    const s = [suggestion({ rowIdx: 1 }), suggestion({ rowIdx: 2 })];
    expect([...effectiveAcceptedRowIdxs(s, new Set([1, 2, 9]), new Set([2, 9]))]).toEqual([2]);
  });
});

describe('summarizeImportSelection', () => {
  const rows = [
    row({ idx: 1, kind: 'expense' }),
    row({ idx: 2, kind: 'expense' }),
    row({ idx: 3, kind: 'income' }),
    row({ idx: 4, kind: 'income' }),
    row({ idx: 5, kind: 'fx' }),
    row({ idx: 6, kind: 'expense', alreadyImported: true }),
  ];

  it('counts every selected row by kind when there are no transfers', () => {
    expect(summarizeImportSelection(rows, new Set([1, 2, 3, 4, 5, 6]), new Set())).toEqual({
      expenses: 2,
      incomes: 2,
      exchanges: 1,
      transfers: 0,
    });
  });

  it('moves accepted transfer rows out of the expense and income counts', () => {
    expect(summarizeImportSelection(rows, new Set([1, 2, 3, 4, 5]), new Set([1, 4]))).toEqual({
      expenses: 1,
      incomes: 1,
      exchanges: 1,
      transfers: 2,
    });
  });

  it('ignores unselected rows', () => {
    expect(summarizeImportSelection(rows, new Set([1]), new Set([1, 3]))).toEqual({
      expenses: 0,
      incomes: 0,
      exchanges: 0,
      transfers: 1,
    });
  });
});

describe('setTransferAccepted', () => {
  it('adds and removes without mutating the input', () => {
    const start = new Set([1]);
    expect([...setTransferAccepted(start, 2, true)].sort()).toEqual([1, 2]);
    expect([...setTransferAccepted(start, 1, false)]).toEqual([]);
    expect([...start]).toEqual([1]);
  });
});
