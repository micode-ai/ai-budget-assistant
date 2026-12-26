import { useAccountStore } from '../accountStore';

jest.mock('../../db/accountRepository', () => ({ deleteAccountFromDb: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../db/expenseRepository', () => ({}));
jest.mock('../../db/childRepository', () => ({}));
jest.mock('../../db/walletRepository', () => ({}));
jest.mock('../../db/currencyExchangeRepository', () => ({}));
jest.mock('../../services/secureStorage', () => ({
  secureStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('../../services/api', () => ({
  api: { archiveAccount: jest.fn().mockResolvedValue(undefined), setAccountIdGetter: jest.fn() },
}));
jest.mock('../../services/trip.api', () => ({ tripApi: {} }));
jest.mock('../categoryStore', () => ({ useCategoryStore: { getState: () => ({ reset: jest.fn() }) } }));

const account = (id: string, extra: object = {}) => ({ id, type: 'shared', myRole: 'owner', ...extra }) as any;

describe('accountStore — archived accounts', () => {
  beforeEach(() => {
    useAccountStore.setState({
      accounts: [account('a1'), account('a2')],
      archivedAccounts: [account('old', { archivedAt: '2026-01-01T00:00:00Z' })],
      currentAccountId: 'a1',
    });
  });

  it('opens an archived account read-only and drops it again on leaving', async () => {
    await useAccountStore.getState().switchAccount('old');
    expect(useAccountStore.getState().canEdit()).toBe(false);
    expect(useAccountStore.getState().isOwner()).toBe(false);
    // The real role stays on the archived list, which is where Unarchive is offered.
    expect(useAccountStore.getState().archivedAccounts[0].myRole).toBe('owner');

    await useAccountStore.getState().switchAccount('a2');
    expect(useAccountStore.getState().accounts.map((a) => a.id)).toEqual(['a1', 'a2']);
    expect(useAccountStore.getState().canEdit()).toBe(true);
  });

  it('archiving the selected account moves to a live one', async () => {
    await useAccountStore.getState().archiveAccount('a1');
    expect(useAccountStore.getState().currentAccountId).toBe('a2');
    expect(useAccountStore.getState().accounts.map((a) => a.id)).toEqual(['a2']);
  });
});
