import type { ContextHintsResponse, MirrorPair, MirrorPairRow } from '@budget/shared-types';
import {
  findMirrorPair,
  mirrorTransferPrefill,
  mirrorHintFor,
  mirrorHintText,
  mirrorPairsFor,
  mirrorSubject,
  recordMirrorAsTransfer,
  recordMirrorAsTransferDetailed,
  mirrorEditable,
  mirrorFormMatchesPair,
  mirrorPairForSubmit,
  pairCoveredByTransfer,
  rowStillMatchesPair,
  rowMatches,
  transferValuesFromPair,
  walletMirrorPair,
  type MirrorTransferDeps,
  type TransferValues,
} from '../mirrorTransfer';
import { pickExpenseDetailHint } from '../expenseDetailHint';
import { parseTransferPrefill, transferPrefillParams } from '../../wallet/transferPrefill';

const expenseRow: MirrorPairRow = {
  id: 'e1',
  clientId: 'ce1',
  accountId: 'A',
  accountName: 'Main',
  date: '2026-11-20',
  description: 'To savings',
};
const incomeRow: MirrorPairRow = {
  id: 'i1',
  clientId: 'ci1',
  accountId: 'B',
  accountName: 'Savings',
  date: '2026-11-21',
  description: null,
};
const pair: MirrorPair = { expense: expenseRow, income: incomeRow, amount: 250, currencyCode: 'PLN' };

const answer = (over: Partial<ContextHintsResponse> = {}): ContextHintsResponse =>
  ({
    accountId: 'A',
    similarCategories: [],
    otherAccountsActive: false,
    recurringCandidates: [],
    unusedCategories: [],
    mirrorPairs: [pair],
    currentAccountHasTransactions: true,
    otherAccountsHaveTransactions: true,
    ...over,
  }) as ContextHintsResponse;

const values: TransferValues = transferValuesFromPair(pair);

function deps(
  calls: string[],
  opts: {
    transfer: 'saved' | 'failed';
    remote?: 'ok' | 'throw' | 'gone';
    localCheck?: boolean;
    otherCheck?: boolean | 'throw';
  },
): MirrorTransferDeps {
  return {
    checkLocalRow: (kind, row) => {
      if (opts.localCheck === false) calls.push(`check-local:${kind}:${row.id}`);
      return opts.localCheck !== false;
    },
    checkOtherRow: async (kind, row) => {
      if (opts.otherCheck !== undefined) calls.push(`check-other:${kind}:${row.id}`);
      if (opts.otherCheck === 'throw') throw new Error('offline');
      return opts.otherCheck !== false;
    },
    addTransferAwaited: async () => {
      calls.push('transfer');
      return { status: opts.transfer };
    },
    deleteRemoteRow: async (kind, row) => {
      calls.push(`remote:${kind}:${row.id}`);
      if (opts.remote === 'throw') throw new Error('offline');
      if (opts.remote === 'gone') throw Object.assign(new Error('Not found'), { status: 404 });
    },
    deleteLocalRow: (kind, row) => {
      calls.push(`local:${kind}:${row.id}`);
    },
  };
}

describe('recordMirrorAsTransfer', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('creates the transfer first, then deletes the other account row, then the current one', async () => {
    const calls: string[] = [];
    const r = await recordMirrorAsTransfer(pair, 'A', values, deps(calls, { transfer: 'saved' }));
    expect(r).toBe('done');
    expect(calls).toEqual(['transfer', 'remote:income:i1', 'local:expense:e1']);
  });

  it('from the income side, the other account row is the expense', async () => {
    const calls: string[] = [];
    const r = await recordMirrorAsTransfer(pair, 'B', values, deps(calls, { transfer: 'saved' }));
    expect(r).toBe('done');
    expect(calls).toEqual(['transfer', 'remote:expense:e1', 'local:income:i1']);
  });

  it('a failed or offline transfer deletes nothing', async () => {
    const calls: string[] = [];
    expect(await recordMirrorAsTransfer(pair, 'A', values, deps(calls, { transfer: 'failed' }))).toBe('failed');
    expect(calls).toEqual(['transfer']);
  });

  it('a transfer that throws deletes nothing and fails', async () => {
    const calls: string[] = [];
    const d = deps(calls, { transfer: 'saved' });
    d.addTransferAwaited = async () => {
      calls.push('transfer');
      throw new Error('boom');
    };
    expect(await recordMirrorAsTransfer(pair, 'A', values, d)).toBe('failed');
    expect(calls).toEqual(['transfer']);
  });

  it('a failed remote delete is partial and keeps the current row', async () => {
    const calls: string[] = [];
    const r = await recordMirrorAsTransfer(pair, 'A', values, deps(calls, { transfer: 'saved', remote: 'throw' }));
    expect(r).toBe('partial');
    expect(calls).toEqual(['transfer', 'remote:income:i1']);
  });

  it('a remote 404 is partial too (the row may have moved to a third account)', async () => {
    const calls: string[] = [];
    const r = await recordMirrorAsTransferDetailed(pair, 'A', values, deps(calls, { transfer: 'saved', remote: 'gone' }));
    expect(r).toEqual({ outcome: 'partial', remaining: incomeRow });
    expect(calls).toEqual(['transfer', 'remote:income:i1']);
  });

  it('a failed current-row delete is partial and names this account row', async () => {
    const calls: string[] = [];
    const d = deps(calls, { transfer: 'saved' });
    d.deleteLocalRow = async (kind, row) => {
      calls.push(`local:${kind}:${row.id}`);
      throw new Error('offline');
    };
    const r = await recordMirrorAsTransferDetailed(pair, 'A', values, d);
    expect(r).toEqual({ outcome: 'partial', remaining: expenseRow });
    expect(calls).toEqual(['transfer', 'remote:income:i1', 'local:expense:e1']);
  });

  it('a transfer between other accounts than the pair (edited in the form) records and deletes nothing', async () => {
    const calls: string[] = [];
    const d = deps(calls, { transfer: 'saved' });
    for (const edited of [
      { ...values, fromAccountId: 'C', toAccountId: 'D' },
      { ...values, fromAccountId: 'B', toAccountId: 'A' },
      { ...values, fromCurrency: 'EUR' as const },
    ]) {
      expect(await recordMirrorAsTransfer(pair, 'A', edited, d)).toBe('failed');
    }
    expect(calls).toEqual([]);
  });

  it('the current row no longer paired (edited since the answer) records and deletes nothing', async () => {
    const calls: string[] = [];
    const r = await recordMirrorAsTransfer(pair, 'A', values, deps(calls, { transfer: 'saved', localCheck: false }));
    expect(r).toBe('failed');
    expect(calls).toEqual(['check-local:expense:e1']);
  });

  it('the other row gone, edited or unreadable records and deletes nothing', async () => {
    for (const otherCheck of [false, 'throw'] as const) {
      const calls: string[] = [];
      const r = await recordMirrorAsTransfer(pair, 'A', values, deps(calls, { transfer: 'saved', otherCheck }));
      expect(r).toBe('failed');
      expect(calls).toEqual(['check-other:income:i1']);
    }
  });

  it('both rows re-read and still paired: the action runs', async () => {
    const calls: string[] = [];
    const r = await recordMirrorAsTransfer(pair, 'A', values, deps(calls, { transfer: 'saved', otherCheck: true }));
    expect(r).toBe('done');
    expect(calls).toEqual(['check-other:income:i1', 'transfer', 'remote:income:i1', 'local:expense:e1']);
  });

  it('a pair with no row in the current account touches nothing', async () => {
    const calls: string[] = [];
    expect(await recordMirrorAsTransfer(pair, 'C', values, deps(calls, { transfer: 'saved' }))).toBe('failed');
    expect(calls).toEqual([]);
  });
});

describe('transferValuesFromPair', () => {
  it('moves the money from the expense account to the income account on the expense day', () => {
    expect(values.fromAccountId).toBe('A');
    expect(values.toAccountId).toBe('B');
    expect(values.fromCurrency).toBe('PLN');
    expect(values.toCurrency).toBe('PLN');
    expect(values.fromAmount).toBe(250);
    expect(values.toAmount).toBe(250);
    expect(values.exchangeRate).toBe(1);
    expect(values.countAsIncome).toBe(false);
    // Local calendar day, never a UTC parse.
    expect([values.date.getFullYear(), values.date.getMonth(), values.date.getDate()]).toEqual([2026, 10, 20]);
  });
});

describe('rowMatches / mirrorHintFor', () => {
  it('matches a detail row by server id or clientId', () => {
    expect(rowMatches(expenseRow, { id: 'e1' })).toBe(true);
    expect(rowMatches(expenseRow, { id: 'local', serverId: 'e1' })).toBe(true);
    expect(rowMatches(expenseRow, { id: 'ce1' })).toBe(true);
    expect(rowMatches(expenseRow, { id: 'local', clientId: 'ce1' })).toBe(true);
    expect(rowMatches(expenseRow, { id: 'other', serverId: null, clientId: null })).toBe(false);
  });

  it('a null clientId never matches a row with no clientId', () => {
    expect(rowMatches({ ...expenseRow, clientId: null }, { id: 'x', clientId: null })).toBe(false);
  });

  it('picks the pair whose row of the given kind is this row', () => {
    expect(mirrorHintFor([pair], { id: 'local', serverId: 'e1' }, 'expense')).toBe(pair);
    expect(mirrorHintFor([pair], { id: 'local', serverId: 'e1' }, 'income')).toBeNull();
    expect(mirrorHintFor([pair], { id: 'i1' }, 'income')).toBe(pair);
    expect(mirrorHintFor([pair], null, 'expense')).toBeNull();
  });

  it('drops a pair whose row no longer has the paired amount or currency (edited since)', () => {
    expect(mirrorHintFor([pair], { id: 'e1', amount: 250.001, currencyCode: 'PLN' }, 'expense')).toBe(pair);
    expect(mirrorHintFor([pair], { id: 'e1', amount: 251, currencyCode: 'PLN' }, 'expense')).toBeNull();
    expect(mirrorHintFor([pair], { id: 'e1', amount: 250, currencyCode: 'EUR' }, 'expense')).toBeNull();
  });
});

describe('mirrorPairsFor', () => {
  it('ignores an answer stamped for another account', () => {
    expect(mirrorPairsFor(answer({ accountId: 'B' }), 'A')).toEqual([]);
    expect(mirrorPairsFor(answer(), 'A')).toEqual([pair]);
    expect(mirrorPairsFor(null, 'A')).toEqual([]);
    expect(mirrorPairsFor(answer(), null)).toEqual([]);
  });

  it('reads a missing field as no pairs', () => {
    const legacy = answer();
    delete (legacy as Partial<ContextHintsResponse>).mirrorPairs;
    expect(mirrorPairsFor(legacy, 'A')).toEqual([]);
  });

  it('keeps only pairs with exactly one row in the current account', () => {
    const foreign: MirrorPair = { ...pair, expense: { ...expenseRow, accountId: 'C' } };
    expect(mirrorPairsFor(answer({ mirrorPairs: [foreign, pair] }), 'A')).toEqual([pair]);
  });
});

describe('subject, wallet pick and copy', () => {
  it('the subject is both server ids', () => {
    expect(mirrorSubject(pair)).toBe('e1|i1');
  });

  it('the wallet takes the first pair not dismissed', () => {
    const second: MirrorPair = { ...pair, expense: { ...expenseRow, id: 'e2' } };
    expect(walletMirrorPair([pair, second], new Set())).toBe(pair);
    expect(walletMirrorPair([pair, second], new Set(['mirrorTransfer:e1|i1']))).toBe(second);
    expect(walletMirrorPair([pair], new Set(['mirrorTransfer:e1|i1']))).toBeNull();
  });

  it('names the other account, by which side is in the current account', () => {
    const t = (key: string, o?: Record<string, unknown>) => `${key}(${String(o?.account)})`;
    expect(mirrorHintText(pair, 'A', t)).toBe('contextHints.mirrorToAccount(Savings)');
    expect(mirrorHintText(pair, 'B', t)).toBe('contextHints.mirrorFromAccount(Main)');
  });
});

describe('pickExpenseDetailHint', () => {
  it('expense detail arbiter prefers H7 over H8', () => {
    const h7 = { id: 'moveTheRest' as const };
    const h8 = { id: 'mirrorTransfer' as const };
    expect(pickExpenseDetailHint([h7, h8])).toBe(h7);
    expect(pickExpenseDetailHint([null, h8])).toBe(h8);
    expect(pickExpenseDetailHint([null, null])).toBeNull();
  });
});

describe('edit before saving', () => {
  it('prefills the form with the pair and both row ids, and finds the pair back', () => {
    const p = mirrorTransferPrefill(pair);
    expect(p).toEqual({
      fromAccountId: 'A',
      toAccountId: 'B',
      amount: '250.00',
      currencyCode: 'PLN',
      date: '2026-11-20',
      mirrorExpenseId: 'e1',
      mirrorIncomeId: 'i1',
    });
    expect(findMirrorPair([pair], 'e1', 'i1')).toBe(pair);
    expect(findMirrorPair([pair], 'e1', undefined)).toBeNull();
    expect(findMirrorPair([pair], 'e1', 'i2')).toBeNull();
  });

  it('route params round-trip; without both mirror ids the form only prefills', () => {
    const params = transferPrefillParams(mirrorTransferPrefill(pair));
    expect(parseTransferPrefill(params)).toEqual(mirrorTransferPrefill(pair));
    const { mirrorIncomeId: _drop, ...half } = params;
    expect(parseTransferPrefill(half)?.mirrorExpenseId).toBeUndefined();
    expect(parseTransferPrefill({})).toBeNull();
    expect(parseTransferPrefill({ ...params, amount: 'abc' })).toBeNull();
  });
});

describe('mirrorFormMatchesPair', () => {
  const form = { fromAccountId: 'A', toAccountId: 'B', fromCurrency: 'PLN' };
  it('holds only for the pair accounts, in its direction and currency', () => {
    expect(mirrorFormMatchesPair(pair, form)).toBe(true);
    expect(mirrorFormMatchesPair(pair, { ...form, fromAccountId: 'C' })).toBe(false);
    expect(mirrorFormMatchesPair(pair, { ...form, toAccountId: 'D' })).toBe(false);
    expect(mirrorFormMatchesPair(pair, { fromAccountId: 'B', toAccountId: 'A', fromCurrency: 'PLN' })).toBe(false);
    expect(mirrorFormMatchesPair(pair, { ...form, fromCurrency: 'EUR' })).toBe(false);
  });
});

describe('mirrorPairForSubmit (the transfer form submit)', () => {
  const form = { fromAccountId: 'A', toAccountId: 'B', fromCurrency: 'PLN' };
  it('replaces the pair only while the form still moves its money between its accounts', () => {
    expect(mirrorPairForSubmit(pair, form)).toBe(pair);
    expect(mirrorPairForSubmit(null, form)).toBeNull();
  });
  it('accounts changed in the form (by hand or a frequent-transfer chip): a plain transfer, nothing deleted', () => {
    expect(mirrorPairForSubmit(pair, { fromAccountId: 'C', toAccountId: 'D', fromCurrency: 'PLN' })).toBeNull();
    expect(mirrorPairForSubmit(pair, { ...form, toAccountId: 'C' })).toBeNull();
    expect(mirrorPairForSubmit(pair, { ...form, fromCurrency: 'USD' })).toBeNull();
  });
});

describe('rowStillMatchesPair', () => {
  it('a live row in the pair row account with the paired cents and currency', () => {
    expect(rowStillMatchesPair(pair, incomeRow, { accountId: 'B', amount: '250.00', currencyCode: 'PLN' })).toBe(true);
    expect(rowStillMatchesPair(pair, incomeRow, { amount: 250.004, currencyCode: 'PLN' })).toBe(true);
  });
  it('anything else is not the paired row', () => {
    expect(rowStillMatchesPair(pair, incomeRow, null)).toBe(false);
    expect(rowStillMatchesPair(pair, incomeRow, { accountId: 'C', amount: 250, currencyCode: 'PLN' })).toBe(false);
    expect(rowStillMatchesPair(pair, incomeRow, { accountId: 'B', amount: 250.01, currencyCode: 'PLN' })).toBe(false);
    expect(rowStillMatchesPair(pair, incomeRow, { accountId: 'B', amount: 250, currencyCode: 'EUR' })).toBe(false);
    expect(rowStillMatchesPair(pair, incomeRow, { accountId: 'B', amount: 250, currencyCode: 'PLN', isDeleted: true })).toBe(false);
    expect(rowStillMatchesPair(pair, incomeRow, { accountId: 'B', amount: 'x', currencyCode: 'PLN' })).toBe(false);
  });
});

describe('mirrorEditable', () => {
  const acc = (id: string, myRole: string, tripStatus?: string) => ({ id, myRole, tripStatus });
  it('needs write access in both accounts the device knows', () => {
    expect(mirrorEditable(pair, [acc('A', 'owner'), acc('B', 'editor')])).toBe(true);
    expect(mirrorEditable(pair, [acc('A', 'owner'), acc('B', 'viewer')])).toBe(false);
    expect(mirrorEditable(pair, [acc('A', 'viewer'), acc('B', 'owner')])).toBe(false);
    expect(mirrorEditable(pair, [acc('A', 'owner'), acc('B', 'owner', 'archived')])).toBe(false);
    expect(mirrorEditable(pair, [acc('A', 'owner')])).toBe(false);
  });
});

describe('pairCoveredByTransfer', () => {
  const tr = (over: Record<string, unknown> = {}) => ({
    fromAccountId: 'A',
    toAccountId: 'B',
    fromCurrency: 'PLN',
    fromAmount: 250,
    date: new Date(2026, 10, 22),
    ...over,
  });
  it('a live transfer between the two accounts, same currency and cents, within three days covers the pair', () => {
    expect(pairCoveredByTransfer(pair, [tr()])).toBe(true);
    expect(pairCoveredByTransfer(pair, [tr({ fromAccountId: 'B', toAccountId: 'A' })])).toBe(true);
    expect(pairCoveredByTransfer(pair, [tr({ date: '2026-11-24' })])).toBe(true);
  });
  it('anything else does not', () => {
    expect(pairCoveredByTransfer(pair, [])).toBe(false);
    expect(pairCoveredByTransfer(pair, [tr({ isDeleted: true })])).toBe(false);
    expect(pairCoveredByTransfer(pair, [tr({ toAccountId: 'C' })])).toBe(false);
    expect(pairCoveredByTransfer(pair, [tr({ fromCurrency: 'EUR' })])).toBe(false);
    expect(pairCoveredByTransfer(pair, [tr({ fromAmount: 250.5 })])).toBe(false);
    expect(pairCoveredByTransfer(pair, [tr({ date: new Date(2026, 10, 25) })])).toBe(false);
  });
});
