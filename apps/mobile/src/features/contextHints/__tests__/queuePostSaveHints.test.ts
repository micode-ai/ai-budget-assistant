import type { ContextHintsResponse } from '@budget/shared-types';

const mockState = {
  accounts: [] as { id: string; type: string }[],
  expenses: [] as unknown[],
  incomes: [] as unknown[],
  categories: [] as unknown[],
  dismissed: new Set<string>(),
  queued: [] as unknown[],
  hydratedAccountId: 'B' as string | null,
  expensePullAccountId: null as string | null,
  incomePullAccountId: null as string | null,
};

jest.mock('../../../stores/accountStore', () => ({
  useAccountStore: { getState: () => ({ accounts: mockState.accounts, currentAccountId: 'B' }) },
}));
jest.mock('../../../stores/authStore', () => ({ useAuthStore: { getState: () => ({ user: { id: 'u1' } }) } }));
jest.mock('../../../stores/expenseStore', () => ({
  useExpenseStore: {
    getState: () => ({ expenses: mockState.expenses, lastPullAccountId: mockState.expensePullAccountId }),
  },
}));
jest.mock('../../../stores/incomeStore', () => ({
  useIncomeStore: { getState: () => ({ incomes: mockState.incomes, lastPullAccountId: mockState.incomePullAccountId }) },
}));
jest.mock('../../../stores/hydrateTransactions', () => ({
  useHydrationStore: { getState: () => ({ hydratedAccountId: mockState.hydratedAccountId }) },
}));
jest.mock('../../../stores/categoryStore', () => ({
  useCategoryStore: { getState: () => ({ categories: mockState.categories }) },
}));
jest.mock('../../../stores/contextHintStore', () => ({
  useContextHintStore: {
    getState: () => ({ dismissed: mockState.dismissed, queuePostSave: (h: unknown) => mockState.queued.push(h) }),
  },
}));
jest.mock('../../all-accounts/useAllAccounts', () => ({ resolveExcludedAccounts: () => [] }));

// eslint-disable-next-line import/first
import { queuePostSaveHints, snapshotHintsAnswer } from '../queuePostSaveHints';
// eslint-disable-next-line import/first
import { resetContextHintsSession, useContextHintsSession } from '../contextHintsLoader';

const answer = (over: Partial<ContextHintsResponse> = {}): ContextHintsResponse => ({
  accountId: 'B',
  similarCategories: [{ sourceId: 'food', targetId: 'groceries', reason: 'sameName', sharedMerchants: ['Lidl'] }],
  otherAccountsActive: false,
  recurringCandidates: [],
  unusedCategories: [],
  mirrorPairs: [],
  currentAccountHasTransactions: false,
  otherAccountsHaveTransactions: true,
  otherAccountMerchants: [],
  ...over,
});

const cat = (id: string) => ({ id, name: id, type: 'expense', isDeleted: false });
const saved = { kind: 'expense' as const, accountId: 'B', id: 'new-1', merchant: 'Lidl', categoryId: 'food' };

beforeEach(() => {
  resetContextHintsSession();
  mockState.accounts = [
    { id: 'A', type: 'personal' },
    { id: 'B', type: 'personal' },
  ];
  mockState.expenses = [{ id: 'new-1', accountId: 'B', merchant: 'Lidl', categoryId: 'food', isDeleted: false }];
  mockState.incomes = [];
  mockState.categories = [cat('food'), cat('groceries')];
  mockState.dismissed = new Set();
  mockState.queued = [];
  mockState.hydratedAccountId = 'B';
  mockState.expensePullAccountId = null;
  mockState.incomePullAccountId = null;
  useContextHintsSession.setState({ byAccount: { B: answer() } });
});

describe('queuePostSaveHints', () => {
  it('queues H15 first when the merchant is booked on another writable account', () => {
    mockState.accounts = [
      { id: 'A', type: 'personal', name: 'Family', myRole: 'owner' } as never,
      { id: 'B', type: 'personal', name: 'Me', myRole: 'owner' } as never,
    ];
    useContextHintsSession.setState({
      byAccount: {
        B: answer({ otherAccountMerchants: [{ merchantKey: 'lidl', merchant: 'LIDL', accountId: 'A', accountName: 'Old name' }] }),
      },
    });
    queuePostSaveHints(saved, snapshotHintsAnswer());
    expect(mockState.queued).toEqual([
      {
        id: 'likelyOtherAccount',
        accountId: 'B',
        subject: 'B:lidl',
        expenseId: 'new-1',
        merchant: 'Lidl',
        targetAccountId: 'A',
        targetAccountName: 'Family',
      },
    ]);
  });

  it('skips a dismissed H15 and falls through to H3', () => {
    mockState.accounts = [
      { id: 'A', type: 'personal', name: 'Family', myRole: 'owner' } as never,
      { id: 'B', type: 'personal', name: 'Me', myRole: 'owner' } as never,
    ];
    mockState.dismissed = new Set(['likelyOtherAccount:B:lidl']);
    useContextHintsSession.setState({
      byAccount: { B: answer({ otherAccountMerchants: [{ merchantKey: 'lidl', merchant: 'Lidl', accountId: 'A', accountName: 'Family' }] }) },
    });
    queuePostSaveHints(saved, snapshotHintsAnswer());
    expect(mockState.queued).toEqual([{ id: 'secondAccountFirst', accountId: 'B', subject: 'B' }]);
  });

  it('queues H3 before H5, and H3 only once per session', () => {
    queuePostSaveHints(saved, snapshotHintsAnswer());
    expect(mockState.queued).toEqual([{ id: 'secondAccountFirst', accountId: 'B', subject: 'B' }]);
    queuePostSaveHints({ ...saved, id: 'new-2' }, snapshotHintsAnswer());
    expect(mockState.queued[1]).toMatchObject({ id: 'mergeAtSave', subject: 'food|groceries' });
  });

  it('skips H3 when the store already holds another row of the account (not the first save)', () => {
    mockState.incomes = [{ id: 'old', accountId: 'B', isDeleted: false }];
    queuePostSaveHints(saved, snapshotHintsAnswer());
    expect(mockState.queued).toEqual([expect.objectContaining({ id: 'mergeAtSave' })]);
  });

  it('skips H3 while the stores do not hold the saved account yet (its rows could be unseen)', () => {
    mockState.hydratedAccountId = 'A';
    queuePostSaveHints(saved, snapshotHintsAnswer());
    expect(mockState.queued).toEqual([expect.objectContaining({ id: 'mergeAtSave' })]);
  });

  it('web: H3 needs both stores pulled for the saved account', () => {
    const { Platform } = jest.requireActual<typeof import('react-native')>('react-native');
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    try {
      mockState.hydratedAccountId = null;
      mockState.expensePullAccountId = 'B';
      queuePostSaveHints(saved, snapshotHintsAnswer());
      expect(mockState.queued).toEqual([expect.objectContaining({ id: 'mergeAtSave' })]);

      mockState.queued = [];
      mockState.incomePullAccountId = 'B';
      queuePostSaveHints({ ...saved, id: 'new-1' }, snapshotHintsAnswer());
      expect(mockState.queued).toEqual([{ id: 'secondAccountFirst', accountId: 'B', subject: 'B' }]);
    } finally {
      Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
    }
  });

  it('skips H3 when the saved account is not counted', () => {
    mockState.accounts = [{ id: 'A', type: 'personal' }];
    queuePostSaveHints(saved, snapshotHintsAnswer());
    expect(mockState.queued).toEqual([expect.objectContaining({ id: 'mergeAtSave' })]);
  });

  it('does not offer H5 for a pair dismissed as H4', () => {
    mockState.accounts = [{ id: 'B', type: 'personal' }];
    mockState.dismissed = new Set(['similarCategories:food|groceries']);
    queuePostSaveHints(saved, snapshotHintsAnswer());
    expect(mockState.queued).toEqual([]);
  });

  it('queues nothing without a session answer for the saved account', () => {
    useContextHintsSession.setState({ byAccount: {} });
    queuePostSaveHints(saved, snapshotHintsAnswer());
    expect(mockState.queued).toEqual([]);
  });

  it('ignores an answer stored after the pre-save snapshot, for H3 and for H5', () => {
    // Fresh account: no answer yet when the save starts.
    useContextHintsSession.setState({ byAccount: {} });
    const before = snapshotHintsAnswer();
    expect(before).toBeNull();
    // The first load lands while the save is in flight — it would qualify H3 (two counted accounts,
    // empty B) and H5 (a pair the write itself created).
    useContextHintsSession.setState({ byAccount: { B: answer() } });
    queuePostSaveHints(saved, before);
    expect(mockState.queued).toEqual([]);
    // H5 alone (one counted account) is ignored too.
    mockState.accounts = [{ id: 'B', type: 'personal' }];
    queuePostSaveHints({ ...saved, id: 'new-2' }, before);
    expect(mockState.queued).toEqual([]);
  });

  it('uses the pre-save answer, not one replaced during the save', () => {
    mockState.accounts = [{ id: 'B', type: 'personal' }];
    useContextHintsSession.setState({ byAccount: { B: answer({ similarCategories: [] }) } });
    const before = snapshotHintsAnswer();
    useContextHintsSession.setState({ byAccount: { B: answer() } });
    queuePostSaveHints(saved, before);
    expect(mockState.queued).toEqual([]);
  });

  it('ignores a snapshot taken for another account', () => {
    queuePostSaveHints(saved, answer({ accountId: 'A' }));
    expect(mockState.queued).toEqual([]);
  });

  it('never throws', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockState.categories = null as unknown as unknown[];
    mockState.accounts = [{ id: 'B', type: 'personal' }];
    expect(() => queuePostSaveHints(saved, snapshotHintsAnswer())).not.toThrow();
    warn.mockRestore();
  });
});
