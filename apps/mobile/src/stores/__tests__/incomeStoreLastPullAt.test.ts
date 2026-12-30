/**
 * `lastPullAt` is the whole point of ABA-507's store change: it is the only
 * evidence that the server actually answered. If it were never written, or
 * were written on the failure path too, `resolveWebFirstRun` would be a
 * correct function fed a lie — so the field is pinned here rather than left to
 * integration.
 *
 * `incomeStore` is tested rather than `expenseStore` because its pull lives in
 * the store file itself; both success paths are one line apart in shape and
 * the expense twin is asserted structurally by `tsc` (`SyncableState` now
 * carries the field, so the `set()` call cannot silently drop it).
 *
 * The model is `walletStoreWebConsumption.test.ts`: mock the leaves, call the
 * real store action, assert on the state it actually produced.
 */
jest.mock('react-native', () => ({ Platform: { OS: 'web' } }));

jest.mock('@/db/incomeRepository', () => ({
  loadAllIncomes: jest.fn().mockResolvedValue([]),
  insertIncome: jest.fn().mockResolvedValue(undefined),
  upsertIncome: jest.fn().mockResolvedValue(undefined),
  updateIncomeInDb: jest.fn().mockResolvedValue(undefined),
  softDeleteIncomeInDb: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/db/tagRepository', () => ({ getRemovedTagIds: jest.fn().mockResolvedValue([]), getExpenseTagIndex: jest.fn().mockResolvedValue(new Map()), 
  insertIncomeTag: jest.fn().mockResolvedValue(undefined),
  getTagsForIncome: jest.fn().mockResolvedValue([]),
}));

jest.mock('@/db/categoryRepository', () => ({
  getCategoryByNameExcludingId: jest.fn().mockResolvedValue(null),
  mergeCategoryInto: jest.fn().mockResolvedValue(undefined),
  getCategoryById: jest.fn().mockResolvedValue(null),
  upsertCategory: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/db/syncMetadataRepository', () => ({
  setLastSyncTime: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/db/client', () => ({
  withTransaction: jest.fn((fn: () => Promise<void>) => fn()),
}));

jest.mock('@/services/api', () => ({
  api: { getIncomes: jest.fn(), createIncome: jest.fn(), updateIncome: jest.fn() },
}));

jest.mock('@/services/encryptionHelper', () => ({
  keyForWrite: jest.fn(async () => null),
  maybeEncrypt: jest.fn(async (x: unknown) => x),
  maybeDecrypt: jest.fn(async (x: unknown) => x),
}));

jest.mock('@/stores/accountStore', () => ({
  useAccountStore: { getState: jest.fn(() => ({ currentAccountId: 'acc-1' })) },
}));

jest.mock('@/stores/categoryStore', () => ({
  useCategoryStore: { getState: jest.fn(() => ({ loadCategories: jest.fn().mockResolvedValue(undefined) })) },
}));

jest.mock('@/stores/gamificationStore', () => ({
  useGamificationStore: { getState: jest.fn(() => ({})) },
}));

import { useIncomeStore } from '../incomeStore';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { pullStampForAccount, resolveDashboardReadiness } from '@/features/dashboard/dataReadiness';

const getIncomes = api.getIncomes as jest.Mock;
const accountState = useAccountStore.getState as jest.Mock;
const onAccount = (id: string) => accountState.mockReturnValue({ currentAccountId: id });

describe('incomeStore.lastPullAt', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    onAccount('acc-1');
    // reset() is the real logout action, and it must clear this field — a new
    // user inheriting the previous one's "the server answered" evidence is
    // exactly the false positive this whole field exists to prevent.
    useIncomeStore.getState().reset();
  });

  it('pulls again after a reset, even inside the 30s throttle window', async () => {
    // The sign-out/sign-in case (ABA-520). The throttle lives in module scope
    // and used to survive `reset()`, while the login path empties both this
    // store and the local DB — so the first pull after re-login was skipped
    // and the account looked as if it had no income at all.
    getIncomes.mockResolvedValue({ data: [] });

    await useIncomeStore.getState().loadIncomes();
    expect(getIncomes).toHaveBeenCalledTimes(1);

    // Same account, seconds later: without a reset this is correctly skipped.
    await useIncomeStore.getState().loadIncomes();
    expect(getIncomes).toHaveBeenCalledTimes(1);

    useIncomeStore.getState().reset();
    await useIncomeStore.getState().loadIncomes();
    expect(getIncomes).toHaveBeenCalledTimes(2);
  });

  it('starts null, because nothing has answered yet', () => {
    // Breaks if: the initial value is anything but null, or if reset() stops
    // clearing it. Either turns a fresh session into "we already heard back".
    expect(useIncomeStore.getState().lastPullAt).toBeNull();
  });

  it('records the moment the server pull succeeds', () => {
    // Breaks if: `lastPullAt: Date.now()` is dropped from the success-path
    // `set()` in loadIncomes. Without it the dashboard's first-run predicate
    // never leaves 'wait' and the whole feature silently does nothing.
    getIncomes.mockResolvedValue({ data: [] });
    const before = Date.now();

    return useIncomeStore
      .getState()
      .loadIncomes({ force: true })
      .then(() => {
        const { lastPullAt } = useIncomeStore.getState();
        expect(typeof lastPullAt).toBe('number');
        expect(lastPullAt as number).toBeGreaterThanOrEqual(before);
      });
  });

  it('leaves it null when the pull fails, so a failure is never read as an empty account', () => {
    // Breaks if: the assignment is moved above the `await api.getIncomes()`,
    // or out of the inner try into the outer one. On web the failure is
    // swallowed with a console.warn and no error flag is set, so this field
    // staying null is the ONLY way the caller can tell the two apart.
    getIncomes.mockRejectedValue(new Error('offline'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    return useIncomeStore
      .getState()
      .loadIncomes({ force: true })
      .then(() => {
        expect(useIncomeStore.getState().lastPullAt).toBeNull();
        // Pinning the swallow itself: if this ever starts rejecting or setting
        // `error`, the premise of resolveWebFirstRun changes and it should be
        // revisited rather than quietly kept.
        expect(useIncomeStore.getState().error).toBeNull();
        warn.mockRestore();
      });
  });

  // The For-you / desktop-readiness trap: account A pulled fine, the user switches to B and B's pull
  // fails (swallowed). A's stamp must not stand in for B, or the transactions readiness reads true
  // over B's empty store and a For-you pick is made and persisted from data that never loaded.
  it("does not let account A's pull stamp count for account B after B's pull fails", async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    getIncomes.mockResolvedValueOnce({ data: [] });
    await useIncomeStore.getState().loadIncomes();
    expect(useIncomeStore.getState().lastPullAccountId).toBe('acc-1');

    onAccount('acc-2');
    getIncomes.mockRejectedValueOnce(new Error('offline'));
    await useIncomeStore.getState().loadIncomes();

    const { lastPullAt, lastPullAccountId } = useIncomeStore.getState();
    expect(lastPullAt).toBeNull();
    const stamp = pullStampForAccount(lastPullAt, lastPullAccountId, 'acc-2');
    expect(stamp).toBeNull();
    expect(
      resolveDashboardReadiness({
        isWeb: true,
        expensesPullAt: 5,
        incomesPullAt: stamp,
        walletPullAt: null,
        budgetsPullAt: null,
        categoriesReady: false,
        initialWaitElapsed: false,
      }).transactions,
    ).toBe(false);

    // Back to A inside the 30s window: on web A's rows were wiped by B's load, so A must pull
    // again rather than skip into a stampless, empty store.
    onAccount('acc-1');
    getIncomes.mockResolvedValueOnce({ data: [] });
    await useIncomeStore.getState().loadIncomes();
    expect(getIncomes).toHaveBeenCalledTimes(3);
    expect(useIncomeStore.getState().lastPullAccountId).toBe('acc-1');
    warn.mockRestore();
  });
});
