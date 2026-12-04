let mockAccountId: string | null = 'acc-1';
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: mockAccountId }) },
}));
jest.mock('@/services/api', () => ({ api: { list: jest.fn() } }));
jest.mock('react-native-mmkv', () => ({ MMKV: jest.fn().mockImplementation(() => ({ getString: jest.fn(), set: jest.fn() })) }));
import { api } from '@/services/api';
import { useUserSubscriptionStore } from '../userSubscriptionStore';

const apiFn = api.list as unknown as jest.Mock;

describe('userSubscriptionStore account-aware loading', () => {
  beforeEach(() => {
    mockAccountId = 'acc-1';
    apiFn.mockReset();
    useUserSubscriptionStore.getState().reset();
  });

  it('stamps loadedAccountId with the current account on success', async () => {
    apiFn.mockResolvedValueOnce([{ id: 'x' }]);
    await useUserSubscriptionStore.getState().loadSubscriptions();
    expect(useUserSubscriptionStore.getState().loadedAccountId).toBe('acc-1');
    expect(useUserSubscriptionStore.getState().subscriptions).toHaveLength(1);
  });

  it('drops the result entirely when the account changed mid-load', async () => {
    apiFn.mockImplementationOnce(async () => {
      mockAccountId = 'acc-2';
      return [{ id: 'x' }];
    });
    await useUserSubscriptionStore.getState().loadSubscriptions();
    expect(useUserSubscriptionStore.getState().loadedAccountId).toBeNull();
    expect(useUserSubscriptionStore.getState().subscriptions).toHaveLength(0);
    expect(useUserSubscriptionStore.getState().isLoading).toBe(false);
    expect(useUserSubscriptionStore.getState().error).toBeNull();
  });

  it('a stale failure sets no error and records the error against the account on a current failure', async () => {
    apiFn.mockImplementationOnce(async () => {
      mockAccountId = 'acc-2';
      throw new Error('late');
    });
    await useUserSubscriptionStore.getState().loadSubscriptions();
    expect(useUserSubscriptionStore.getState().error).toBeNull();
    expect(useUserSubscriptionStore.getState().isLoading).toBe(false);
    mockAccountId = 'acc-1';
    apiFn.mockRejectedValueOnce(new Error('boom'));
    await useUserSubscriptionStore.getState().loadSubscriptions();
    expect(useUserSubscriptionStore.getState().errorAccountId).toBe('acc-1');
  });

  it('leaves the flag unchanged on failure', async () => {
    apiFn.mockResolvedValueOnce([]);
    await useUserSubscriptionStore.getState().loadSubscriptions();
    apiFn.mockRejectedValueOnce(new Error('offline'));
    await useUserSubscriptionStore.getState().loadSubscriptions();
    expect(useUserSubscriptionStore.getState().loadedAccountId).toBe('acc-1');
    expect(useUserSubscriptionStore.getState().error).toBe('offline');
  });

  it('reset clears the flag', async () => {
    apiFn.mockResolvedValueOnce([]);
    await useUserSubscriptionStore.getState().loadSubscriptions();
    useUserSubscriptionStore.getState().reset();
    expect(useUserSubscriptionStore.getState().loadedAccountId).toBeNull();
  });
});
