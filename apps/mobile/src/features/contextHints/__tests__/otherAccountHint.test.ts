import type { ContextHintsResponse } from '@budget/shared-types';
import { moveToSuggestedAccount, otherAccountFor, otherAccountSubject } from '../otherAccountHint';
import { findSavedExpense } from '../postSaveHints';

const answer = (accountId = 'me'): ContextHintsResponse => ({
  accountId,
  similarCategories: [],
  otherAccountsActive: false,
  recurringCandidates: [],
  unusedCategories: [],
  mirrorPairs: [],
  currentAccountHasTransactions: true,
  otherAccountsHaveTransactions: true,
  otherAccountMerchants: [{ merchantKey: 'biedronka', merchant: 'Biedronka', accountId: 'fam', accountName: 'Family' }],
});
const accounts = [
  { id: 'me', name: 'Me', myRole: 'owner' as const },
  { id: 'fam', name: 'Family home', myRole: 'editor' as const },
];

describe('otherAccountFor', () => {
  it('matches the merchant key and prefers the local account name', () => {
    expect(otherAccountFor(answer(), 'me', '  BIEDRONKA ', accounts)).toEqual({
      merchant: 'BIEDRONKA',
      merchantKey: 'biedronka',
      accountId: 'fam',
      accountName: 'Family home',
    });
  });

  it('needs an answer stamped with the account', () => {
    expect(otherAccountFor(answer('other'), 'me', 'Biedronka', accounts)).toBeNull();
    expect(otherAccountFor(null, 'me', 'Biedronka', accounts)).toBeNull();
  });

  it('is null without a merchant or for an unknown one', () => {
    expect(otherAccountFor(answer(), 'me', '', accounts)).toBeNull();
    expect(otherAccountFor(answer(), 'me', 'Lidl', accounts)).toBeNull();
  });

  it('drops a target the user can no longer write to', () => {
    expect(otherAccountFor(answer(), 'me', 'Biedronka', [accounts[0], { ...accounts[1], myRole: 'viewer' }])).toBeNull();
    expect(
      otherAccountFor(answer(), 'me', 'Biedronka', [accounts[0], { ...accounts[1], tripStatus: 'archived' as const }]),
    ).toBeNull();
    expect(otherAccountFor(answer(), 'me', 'Biedronka', [accounts[0]])).toBeNull();
  });

  it('keys the dismissal by account and merchant', () => {
    expect(otherAccountSubject('me', 'biedronka')).toBe('me:biedronka');
  });
});

describe('moveToSuggestedAccount', () => {
  const t = (k: string, o?: Record<string, unknown>) => `${k}${o?.account ? `:${o.account}` : ''}`;

  it('moves and reports success', async () => {
    const move = jest.fn().mockResolvedValue(undefined);
    const alert = jest.fn();
    const ok = await moveToSuggestedAccount('e1', { accountId: 'fam', accountName: 'Family' }, {
      move,
      alert,
      errorKey: () => 'expenseDetail.moveError',
      t,
    });
    expect(ok).toBe(true);
    expect(move).toHaveBeenCalledWith('e1', 'fam');
    expect(alert).toHaveBeenCalledWith('expenseDetail.moveSuccessTitle', 'expenseDetail.moveSuccess:Family');
  });

  it('reports the move error and resolves false', async () => {
    const alert = jest.fn();
    const ok = await moveToSuggestedAccount('e1', { accountId: 'fam', accountName: 'Family' }, {
      move: jest.fn().mockRejectedValue({ code: 'EXPENSE_ALREADY_IN_TARGET' }),
      alert,
      errorKey: () => 'expenseDetail.moveAlreadyInTarget',
      t,
    });
    expect(ok).toBe(false);
    expect(alert).toHaveBeenCalledWith('common.error', 'expenseDetail.moveAlreadyInTarget:Family');
  });
});

describe('findSavedExpense', () => {
  it('finds the row by any of its ids and skips deleted rows', () => {
    const rows = [
      { id: 'srv', serverId: 'srv', clientId: 'loc', localId: 'loc', isDeleted: false },
      { id: 'gone', serverId: null, clientId: 'x', localId: 'x', isDeleted: true },
    ];
    expect(findSavedExpense(rows, 'loc')?.id).toBe('srv');
    expect(findSavedExpense(rows, 'x')).toBeNull();
  });
});
