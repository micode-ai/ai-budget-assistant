let mockAccountId: string | null = 'acc-1';
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: mockAccountId }) },
}));
jest.mock('@/services/api', () => ({ api: { getGoals: jest.fn() } }));

import { api } from '@/services/api';
import { useGoalStore } from '../goalStore';

const apiFn = api.getGoals as unknown as jest.Mock;

describe('goalStore account-aware loading', () => {
  beforeEach(() => {
    mockAccountId = 'acc-1';
    apiFn.mockReset();
    useGoalStore.getState().reset();
  });

  it('stamps loadedAccountId with the current account on success', async () => {
    apiFn.mockResolvedValueOnce([{ id: 'x' }]);
    await useGoalStore.getState().loadGoals();
    expect(useGoalStore.getState().loadedAccountId).toBe('acc-1');
    expect(useGoalStore.getState().goals).toHaveLength(1);
  });

  it('drops the result entirely when the account changed mid-load', async () => {
    apiFn.mockImplementationOnce(async () => {
      mockAccountId = 'acc-2';
      return [{ id: 'x' }];
    });
    await useGoalStore.getState().loadGoals();
    expect(useGoalStore.getState().loadedAccountId).toBeNull();
    expect(useGoalStore.getState().goals).toHaveLength(0);
    expect(useGoalStore.getState().isLoading).toBe(false);
    expect(useGoalStore.getState().error).toBeNull();
  });

  it('a stale failure sets no error and records the error against the account on a current failure', async () => {
    apiFn.mockImplementationOnce(async () => {
      mockAccountId = 'acc-2';
      throw new Error('late');
    });
    await useGoalStore.getState().loadGoals();
    expect(useGoalStore.getState().error).toBeNull();
    expect(useGoalStore.getState().isLoading).toBe(false);
    mockAccountId = 'acc-1';
    apiFn.mockRejectedValueOnce(new Error('boom'));
    await useGoalStore.getState().loadGoals();
    expect(useGoalStore.getState().errorAccountId).toBe('acc-1');
  });

  it('leaves the flag unchanged on failure', async () => {
    apiFn.mockResolvedValueOnce([]);
    await useGoalStore.getState().loadGoals();
    apiFn.mockRejectedValueOnce(new Error('offline'));
    await useGoalStore.getState().loadGoals();
    expect(useGoalStore.getState().loadedAccountId).toBe('acc-1');
    expect(useGoalStore.getState().error).toBe('offline');
  });

  it('reset clears the flag', async () => {
    apiFn.mockResolvedValueOnce([]);
    await useGoalStore.getState().loadGoals();
    useGoalStore.getState().reset();
    expect(useGoalStore.getState().loadedAccountId).toBeNull();
  });
});
