// The stores form an import cycle that only resolves when authStore is entered first.
import '../../../stores/authStore';

import {
  planUsageSeeds,
  mergeProbeAnswers,
  runUsageSeed,
  takeDueUsageSeeds,
  resetUsageSeedTimes,
  seedKey,
  SEED_RETRY_MS,
  type SeedSnapshot,
} from '../featureUsageSeeding';
import { useAccountStore } from '../../../stores/accountStore';
import { useInstallmentStore } from '../../../stores/installmentStore';
import { useUserSubscriptionStore } from '../../../stores/userSubscriptionStore';
import { useShoppingListStore } from '../../../stores/shoppingListStore';
import { useGroupStore } from '../../../stores/groupStore';
import type { UsageProbe } from '../featureRegistry';

const mockHasItems = jest.fn();
jest.mock('../../../db/shoppingListItemRepository', () => ({
  ...jest.requireActual('../../../db/shoppingListItemRepository'),
  hasShoppingListItems: (...a: unknown[]) => mockHasItems(...a),
}));


const EMPTY: SeedSnapshot = {
  installmentsLoadedFor: null,
  subscriptionCount: 0,
  shoppingListCount: 0,
  shoppingHasItems: false,
  groupCount: 0,
};
const ALL: UsageProbe[] = ['expenses', 'installments', 'trackedSubscriptions', 'shoppingItems', 'groups'];
const plan = (over: Partial<Parameters<typeof planUsageSeeds>[0]> = {}) =>
  planUsageSeeds({
    accountId: 'acc-1',
    probes: ALL,
    platform: 'native',
    snapshot: EMPTY,
    lastRun: new Map(),
    now: 1_000_000,
    ...over,
  });

describe('planUsageSeeds', () => {
  it('seeds all four empty stores, never a probe that is not asked for', () => {
    expect(plan()).toEqual(['installments', 'trackedSubscriptions', 'shoppingItems', 'groups']);
    expect(plan({ probes: ['expenses', 'groups'] })).toEqual(['groups']);
  });

  it('does nothing without a current account', () => {
    expect(plan({ accountId: null })).toEqual([]);
  });

  it('skips a store that already holds data for this account', () => {
    expect(
      plan({
        snapshot: { installmentsLoadedFor: 'acc-1', subscriptionCount: 2, shoppingListCount: 1, shoppingHasItems: true, groupCount: 1 },
      })
    ).toEqual([]);
  });

  it('reloads instalments loaded for another account', () => {
    expect(plan({ probes: ['installments'], snapshot: { ...EMPTY, installmentsLoadedFor: 'acc-2' } })).toEqual(['installments']);
  });

  it('shopping: native asks SQLite while the store shows no item; web loads only when no list is held', () => {
    const listNoItems = { ...EMPTY, shoppingListCount: 1 };
    expect(plan({ probes: ['shoppingItems'], snapshot: listNoItems, platform: 'native' })).toEqual(['shoppingItems']);
    expect(plan({ probes: ['shoppingItems'], snapshot: listNoItems, platform: 'web' })).toEqual([]);
    expect(plan({ probes: ['shoppingItems'], platform: 'web' })).toEqual(['shoppingItems']);
  });

  it('does not repeat a seed for the same account inside the retry window', () => {
    const lastRun = new Map([[seedKey('acc-1', 'groups'), 1_000_000 - 1000]]);
    expect(plan({ probes: ['groups'], lastRun })).toEqual([]);
    expect(plan({ probes: ['groups'], lastRun, now: 1_000_000 + SEED_RETRY_MS })).toEqual(['groups']);
    expect(plan({ probes: ['groups'], lastRun, accountId: 'acc-2' })).toEqual(['groups']);
  });
});

describe('mergeProbeAnswers', () => {
  it('a seed only adds a yes', () => {
    expect(mergeProbeAnswers({ groups: false, debts: true }, { groups: true })).toEqual({ groups: true, debts: true });
    expect(mergeProbeAnswers({ shoppingItems: true }, { shoppingItems: false })).toEqual({ shoppingItems: true });
    expect(mergeProbeAnswers({}, { shoppingItems: false })).toEqual({ shoppingItems: false });
  });
});

describe('runUsageSeed / takeDueUsageSeeds', () => {
  beforeEach(() => {
    resetUsageSeedTimes();
    mockHasItems.mockReset();
    useAccountStore.setState({ currentAccountId: 'acc-1' });
    useInstallmentStore.setState({ plans: [], loadedAccountId: null });
    useUserSubscriptionStore.setState({ subscriptions: [] });
    useShoppingListStore.setState({ lists: [], items: [] });
    useGroupStore.setState({ groups: [] });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('native shopping reads SQLite and answers yes/no without loading the store', async () => {
    const hydrate = jest.spyOn(useShoppingListStore.getState(), 'hydrate');
    mockHasItems.mockResolvedValue(true);
    await expect(runUsageSeed('shoppingItems', 'acc-1', 'native')).resolves.toBe(true);
    expect(mockHasItems).toHaveBeenCalledWith('acc-1');
    expect(hydrate).not.toHaveBeenCalled();
  });

  it('drops a SQLite answer when the account switched meanwhile', async () => {
    mockHasItems.mockImplementation(async () => {
      useAccountStore.setState({ currentAccountId: 'acc-2' });
      return true;
    });
    await expect(runUsageSeed('shoppingItems', 'acc-1', 'native')).resolves.toBeNull();
  });

  it('web shopping runs the store hydrate', async () => {
    const hydrate = jest.fn().mockResolvedValue(undefined);
    useShoppingListStore.setState({ hydrate });
    await expect(runUsageSeed('shoppingItems', 'acc-1', 'web')).resolves.toBeNull();
    expect(hydrate).toHaveBeenCalled();
    expect(mockHasItems).not.toHaveBeenCalled();
  });

  it('instalments and groups use the store load; a failure never rejects', async () => {
    const loadPlans = jest.fn().mockResolvedValue(undefined);
    const loadGroups = jest.fn().mockRejectedValue(new Error('offline'));
    useInstallmentStore.setState({ loadPlans });
    useGroupStore.setState({ loadGroups });
    await expect(runUsageSeed('installments', 'acc-1', 'native')).resolves.toBeNull();
    await expect(runUsageSeed('groups', 'acc-1', 'native')).resolves.toBeNull();
    expect(loadPlans).toHaveBeenCalled();
    expect(loadGroups).toHaveBeenCalled();
  });

  it('tracked subscriptions load from the server only when the cache is empty', async () => {
    const loadSubscriptions = jest.fn().mockResolvedValue(undefined);
    useUserSubscriptionStore.setState({ loadSubscriptions });
    await expect(runUsageSeed('trackedSubscriptions', 'acc-1', 'native')).resolves.toBeNull();
    expect(loadSubscriptions).toHaveBeenCalled();
  });

  it('takeDueUsageSeeds stamps what it hands out, so a reopen does not repeat it', () => {
    expect(takeDueUsageSeeds('acc-1', ['groups', 'installments'], 'native', 5_000)).toEqual(['installments', 'groups']);
    expect(takeDueUsageSeeds('acc-1', ['groups', 'installments'], 'native', 6_000)).toEqual([]);
    expect(takeDueUsageSeeds(null, ['groups'], 'native', 7_000)).toEqual([]);
  });
});
