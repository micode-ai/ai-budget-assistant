// The Plan tab trusts `loadedAccountId` to tell "not loaded for this account" from "no items".
// Exercises the REAL hydrate -> pullAndMergeShoppingLists with SQLite and the API faked.
import { Platform } from 'react-native';

const mockLocal: { id: string; clientId: string; accountId: string; isArchived: boolean; items: [] }[] = [];

jest.mock('@/db/client', () => ({
  executeSql: jest.fn(),
  withTransaction: jest.fn((task: () => Promise<void>) => task()),
}));
jest.mock('@/db/shoppingListRepository', () => ({
  upsertShoppingList: jest.fn().mockResolvedValue(undefined),
  updateShoppingList: jest.fn().mockResolvedValue(undefined),
  deleteShoppingList: jest.fn().mockResolvedValue(undefined),
  markShoppingListSynced: jest.fn().mockResolvedValue(undefined),
  getAllShoppingLists: jest.fn(async () => mockLocal.map((l) => ({ ...l }))),
  getPendingShoppingLists: jest.fn().mockResolvedValue([]),
  getShoppingListCreatedAtMap: jest.fn().mockResolvedValue(new Map()),
}));
jest.mock('@/db/shoppingListItemRepository', () => ({
  getItemsForList: jest.fn().mockResolvedValue([]),
  upsertShoppingListItem: jest.fn().mockResolvedValue(undefined),
  updateShoppingListItem: jest.fn().mockResolvedValue(undefined),
  softDeleteShoppingListItem: jest.fn().mockResolvedValue(undefined),
  getPendingShoppingListItems: jest.fn().mockResolvedValue([]),
  markShoppingListItemSynced: jest.fn().mockResolvedValue(undefined),
  getShoppingListItemCreatedAtMap: jest.fn().mockResolvedValue(new Map()),
}));
jest.mock('@/services/api', () => ({
  api: {
    getLists: jest.fn(),
    getRestockSuggestions: jest.fn().mockResolvedValue([]),
    getDeals: jest.fn().mockResolvedValue([]),
  },
}));
let mockAccountId: string | null = 'acc-1';
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: mockAccountId }) },
}));
jest.mock('../authStore', () => ({ useAuthStore: { getState: () => ({ user: { id: 'u1' } }) } }));
jest.mock('../subscriptionStore', () => ({ useSubscriptionStore: { getState: () => ({ isPro: () => false }) } }));
jest.mock('../upgradeStore', () => ({ useUpgradeStore: { getState: () => ({ show: jest.fn() }) } }));
jest.mock('../../i18n', () => ({ __esModule: true, default: { t: (k: string) => k } }));

import { api } from '@/services/api';
import { useShoppingListStore } from '../shoppingListStore';

const getLists = api.getLists as jest.Mock;
const originalOS = Platform.OS;
const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });

beforeEach(() => {
  mockAccountId = 'acc-1';
  mockLocal.length = 0;
  getLists.mockReset();
  useShoppingListStore.getState().reset();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => setOS(originalOS));

describe('shoppingListStore.loadedAccountId', () => {
  // Catches: a section stuck on its skeleton after the lists answered.
  it('is stamped after a successful hydrate', async () => {
    setOS('android');
    getLists.mockResolvedValueOnce([]);
    await useShoppingListStore.getState().hydrate();
    expect(useShoppingListStore.getState().loadedAccountId).toBe('acc-1');
  });

  // Catches: native offline hiding the lists SQLite already holds behind a retry row.
  it('native: the SQLite answer stamps even when the server pull fails', async () => {
    setOS('android');
    mockLocal.push({ id: 'L', clientId: 'L', accountId: 'acc-1', isArchived: false, items: [] });
    getLists.mockRejectedValueOnce(new Error('offline'));
    await useShoppingListStore.getState().hydrate();
    expect(useShoppingListStore.getState().loadedAccountId).toBe('acc-1');
  });

  // Catches: web reading its always-empty SQLite mock as "no items" when the pull failed.
  it('web: a failed server pull leaves no stamp', async () => {
    setOS('web');
    getLists.mockRejectedValueOnce(new Error('Failed to fetch'));
    await useShoppingListStore.getState().hydrate();
    expect(useShoppingListStore.getState().loadedAccountId).toBeNull();
  });

  // Catches: web showing "empty" for account A off A's old stamp after B's failed pull wiped the lists.
  it('web: A loaded, switch to B whose pull fails, back to A whose pull fails -> no stamp for A', async () => {
    setOS('web');
    getLists.mockResolvedValueOnce([]);
    await useShoppingListStore.getState().hydrate();
    expect(useShoppingListStore.getState().loadedAccountId).toBe('acc-1');

    mockAccountId = 'acc-2';
    getLists.mockRejectedValueOnce(new Error('Failed to fetch'));
    await useShoppingListStore.getState().hydrate();
    expect(useShoppingListStore.getState().loadedAccountId).toBeNull();

    mockAccountId = 'acc-1';
    getLists.mockRejectedValueOnce(new Error('Failed to fetch'));
    await useShoppingListStore.getState().hydrate();
    expect(useShoppingListStore.getState().loadedAccountId).toBeNull();
  });

  // Catches: a failed web refetch of the same account keeping its stamp over the wiped lists.
  it('web: a failed refetch of the same account clears the stamp', async () => {
    setOS('web');
    getLists.mockResolvedValueOnce([]);
    await useShoppingListStore.getState().hydrate();
    getLists.mockRejectedValueOnce(new Error('Failed to fetch'));
    await useShoppingListStore.getState().hydrate();
    expect(useShoppingListStore.getState().loadedAccountId).toBeNull();
  });

  // Catches: the previous account's or user's stamp surviving the data it described.
  it('reset and a hydrate with no account clear the stamp', async () => {
    useShoppingListStore.setState({ loadedAccountId: 'acc-1' });
    useShoppingListStore.getState().reset();
    expect(useShoppingListStore.getState().loadedAccountId).toBeNull();

    useShoppingListStore.setState({ loadedAccountId: 'acc-1' });
    mockAccountId = null;
    await useShoppingListStore.getState().hydrate();
    expect(useShoppingListStore.getState().loadedAccountId).toBeNull();
  });
});
