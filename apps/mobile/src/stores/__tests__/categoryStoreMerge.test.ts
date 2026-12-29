/**
 * `categoryStore.mergeCategory` (ABA-915): resolve the device's ids to the
 * server's before asking it to move money, stay online-only, and mirror the
 * move locally without re-pushing what the server already has.
 */

jest.mock('@/services/api', () => ({
  api: {
    getCategories: jest.fn(),
    mergeCategory: jest.fn(),
    setLogoutHandler: jest.fn(),
    setAccountIdGetter: jest.fn(),
  },
}));

jest.mock('react-native-mmkv', () => ({
  MMKV: jest.fn().mockImplementation(() => ({
    getString: () => undefined,
    getNumber: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  })),
}));

const mockMergeInto = jest.fn();
const mockReparent = jest.fn();
const mockGetAll = jest.fn();

jest.mock('@/db/categoryRepository', () => ({
  getAllCategories: (...a: any[]) => mockGetAll(...a),
  upsertCategory: jest.fn().mockResolvedValue(undefined),
  getCategoryById: jest.fn().mockResolvedValue(null),
  getCategoryByClientId: jest.fn().mockResolvedValue(null),
  remapCategoryId: jest.fn().mockResolvedValue(undefined),
  getCategoryByNameExcludingId: jest.fn().mockResolvedValue(null),
  getKeyConvergenceCandidates: jest.fn().mockResolvedValue([]),
  mergeCategoryInto: (...a: any[]) => mockMergeInto(...a),
  reparentMergedChildren: (...a: any[]) => mockReparent(...a),
  categoryExistsById: jest.fn().mockResolvedValue(true),
  countCategoryReferences: jest.fn(),
  deleteCategory: jest.fn(),
}));

jest.mock('@/services/secureStorage', () => ({
  secureStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('@/db/syncMetadataRepository', () => ({ setLastSyncTime: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/stores/accountStore', () => ({
  useAccountStore: { getState: jest.fn(() => ({ currentAccountId: 'acc-1' })) },
}));
jest.mock('@/stores/authStore', () => ({ useAuthStore: { getState: jest.fn(() => ({ user: { id: 'u1' } })) } }));
jest.mock('@/services/encryptionHelper', () => ({
  keyForWrite: jest.fn(async () => null),
  maybeEncrypt: jest.fn().mockImplementation(async (_t: string, data: any) => ({ payload: data })),
  maybeDecrypt: jest.fn().mockImplementation(async (_t: string, cat: any) => ({ ...cat })),
}));

import { useCategoryStore } from '../categoryStore';
import { useConnectivityStore } from '@/services/connectivity';
import { CategoryMergeError } from '@/features/categories/categoryMerge';
import { api } from '@/services/api';

const SOURCE = { id: 'local-src', clientId: 'local-src', name: 'Cafe', type: 'expense' as const };
const TARGET = { id: 'srv-tgt', name: 'Food', type: 'expense' as const };
const SERVER = [
  { id: 'srv-src', clientId: 'local-src', name: 'Cafe', type: 'expense', accountId: 'acc-1' },
  { id: 'srv-tgt', name: 'Food', type: 'expense', accountId: 'acc-1' },
];

beforeEach(() => {
  jest.clearAllMocks();
  mockMergeInto.mockResolvedValue(undefined);
  mockReparent.mockResolvedValue(undefined);
  mockGetAll.mockResolvedValue([]);
  (api.getCategories as jest.Mock).mockResolvedValue(SERVER);
  (api.mergeCategory as jest.Mock).mockResolvedValue({ merged: true });
  useConnectivityStore.setState({ status: 'online' });
  useCategoryStore.setState({
    categories: [SOURCE as any, TARGET as any, { id: 'child', name: 'Espresso', type: 'expense', parentId: 'local-src' } as any],
    isInitialized: true,
    isLoading: false,
  });
});

describe('categoryStore.mergeCategory', () => {
  it('calls the server with resolved server ids and mirrors locally without marking pending', async () => {
    await useCategoryStore.getState().mergeCategory('local-src', 'srv-tgt');

    expect(api.mergeCategory).toHaveBeenCalledWith('srv-src', 'srv-tgt');
    expect(mockMergeInto).toHaveBeenCalledWith('local-src', 'srv-tgt', { markPending: false });
    expect(mockReparent).toHaveBeenCalledWith('local-src', 'srv-tgt', null);
  });

  it('removes the source from memory and re-parents its children when there is no local DB (web)', async () => {
    (api.getCategories as jest.Mock)
      .mockResolvedValueOnce(SERVER)
      .mockResolvedValueOnce([]); // the convergence pull answers nothing useful
    await useCategoryStore.getState().mergeCategory('local-src', 'srv-tgt');

    const ids = useCategoryStore.getState().categories.map((c) => c.id);
    expect(ids).not.toContain('local-src');
    expect(useCategoryStore.getState().categories.find((c) => c.id === 'child')?.parentId).toBe('srv-tgt');
  });

  it('refuses offline without touching the server or SQLite', async () => {
    useConnectivityStore.setState({ status: 'offline' });
    await expect(useCategoryStore.getState().mergeCategory('local-src', 'srv-tgt')).rejects.toMatchObject({
      reason: 'offline',
    });
    expect(api.getCategories).not.toHaveBeenCalled();
    expect(mockMergeInto).not.toHaveBeenCalled();
  });

  it('maps a fetch failure with no status to offline', async () => {
    (api.getCategories as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(useCategoryStore.getState().mergeCategory('local-src', 'srv-tgt')).rejects.toBeInstanceOf(
      CategoryMergeError,
    );
    expect(mockMergeInto).not.toHaveBeenCalled();
  });

  it('maps a server 400 to refused and leaves local data alone', async () => {
    (api.mergeCategory as jest.Mock).mockRejectedValue(Object.assign(new Error('bad'), { status: 400 }));
    await expect(useCategoryStore.getState().mergeCategory('local-src', 'srv-tgt')).rejects.toMatchObject({
      reason: 'refused',
    });
    expect(mockMergeInto).not.toHaveBeenCalled();
  });

  it('refuses a global system source before calling the server', async () => {
    (api.getCategories as jest.Mock).mockResolvedValue([
      { id: 'srv-src', clientId: 'local-src', name: 'Cafe', type: 'expense', accountId: null, isSystem: true },
      SERVER[1],
    ]);
    await expect(useCategoryStore.getState().mergeCategory('local-src', 'srv-tgt')).rejects.toMatchObject({
      reason: 'system',
    });
    expect(api.mergeCategory).not.toHaveBeenCalled();
  });

  it('refuses when the target has not reached the server', async () => {
    (api.getCategories as jest.Mock).mockResolvedValue([SERVER[0]]);
    await expect(useCategoryStore.getState().mergeCategory('local-src', 'srv-tgt')).rejects.toMatchObject({
      reason: 'targetNotSynced',
    });
    expect(api.mergeCategory).not.toHaveBeenCalled();
  });

  it('merges a never-synced source locally only, marking the moved rows pending', async () => {
    (api.getCategories as jest.Mock).mockResolvedValue([SERVER[1]]);
    useCategoryStore.setState({
      categories: [{ id: 'fresh', name: 'Brand new', type: 'expense' } as any, TARGET as any],
    });
    await useCategoryStore.getState().mergeCategory('fresh', 'srv-tgt');

    expect(api.mergeCategory).not.toHaveBeenCalled();
    expect(mockMergeInto).toHaveBeenCalledWith('fresh', 'srv-tgt', { markPending: true });
  });

  it('refuses a type mismatch or self-merge locally', async () => {
    useCategoryStore.setState({
      categories: [SOURCE as any, { id: 'inc', name: 'Salary', type: 'income' } as any],
    });
    await expect(useCategoryStore.getState().mergeCategory('local-src', 'inc')).rejects.toMatchObject({
      reason: 'refused',
    });
    await expect(useCategoryStore.getState().mergeCategory('local-src', 'local-src')).rejects.toMatchObject({
      reason: 'refused',
    });
    expect(api.getCategories).not.toHaveBeenCalled();
  });
});
