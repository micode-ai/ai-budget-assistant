/** H10 waits for the rate watches to be loaded for THIS user (`loadedForUserId`). */
jest.mock('@/services/api', () => ({
  api: { getRateWatches: jest.fn(), createRateWatch: jest.fn(), deleteRateWatch: jest.fn() },
}));

let mockUserId: string | null = 'u1';
jest.mock('../authStore', () => ({
  useAuthStore: { getState: () => ({ user: mockUserId ? { id: mockUserId } : null }) },
}));

import { api } from '@/services/api';
import { useExchangeRateWatchStore } from '../exchangeRateWatchStore';

const mockApi = api as unknown as Record<string, jest.Mock>;
const setUser = (id: string | null) => {
  mockUserId = id;
};

beforeEach(() => {
  jest.clearAllMocks();
  useExchangeRateWatchStore.getState().reset();
  setUser('u1');
});

describe('exchangeRateWatchStore.loadedForUserId', () => {
  it('is set to the signed-in user on a successful load', async () => {
    mockApi.getRateWatches.mockResolvedValue([]);
    await useExchangeRateWatchStore.getState().loadWatches();
    expect(useExchangeRateWatchStore.getState().loadedForUserId).toBe('u1');
  });

  it('stays null when the load fails', async () => {
    mockApi.getRateWatches.mockRejectedValue(new Error('offline'));
    await useExchangeRateWatchStore.getState().loadWatches();
    expect(useExchangeRateWatchStore.getState().loadedForUserId).toBeNull();
  });

  it('a load that lands after sign-out stamps nothing', async () => {
    let resolve: (v: unknown[]) => void = () => {};
    mockApi.getRateWatches.mockReturnValue(new Promise((r) => { resolve = r; }));
    const p = useExchangeRateWatchStore.getState().loadWatches();
    useExchangeRateWatchStore.getState().reset();
    setUser(null);
    resolve([{ id: 'w1' }]);
    await p;
    expect(useExchangeRateWatchStore.getState().loadedForUserId).toBeNull();
    expect(useExchangeRateWatchStore.getState().watches).toEqual([]);
  });

  it('reset clears the stamp and the list', async () => {
    mockApi.getRateWatches.mockResolvedValue([{ id: 'w1' }]);
    await useExchangeRateWatchStore.getState().loadWatches();
    useExchangeRateWatchStore.getState().reset();
    expect(useExchangeRateWatchStore.getState()).toMatchObject({ loadedForUserId: null, watches: [] });
  });
});
