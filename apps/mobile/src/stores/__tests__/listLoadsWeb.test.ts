/**
 * On web the local DB is a stand-in that always reads back empty, so a store may call a list loaded
 * only after the server's answer, and must show what the server sent (ABA-1133).
 */
jest.mock('react-native', () => ({ Platform: { OS: 'web' } }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid' }));
jest.mock('@/services/api', () => ({
  api: {
    getPortfolioHoldings: jest.fn(),
    getInvestmentTransactions: jest.fn(),
    getTags: jest.fn(),
  },
}));
jest.mock('@/services/encryptionHelper', () => ({ maybeDecrypt: async (_t: string, row: unknown) => row }));
jest.mock('@/db/investmentRepository', () => ({}));
jest.mock('@/db/tagRepository', () => ({ getAllTags: async () => [], upsertTag: async () => undefined }));
jest.mock('@/db/entityQueueRepository', () => ({ getPendingEntityIds: async () => new Set() }));
jest.mock('../entityQueue', () => ({
  drainEntityQueue: async () => undefined,
  queueEntityChange: async () => undefined,
  queueUnsentRows: async () => undefined,
  trackEntityChanges: () => ({ ids: new Set(), stop: () => undefined }),
}));
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: 'acc-1', accounts: [] }) },
}));

import { api } from '@/services/api';
import { clearListLoads, listLoadStatus, useListLoads, type ListKey } from '@/features/loading/listLoads';
import { useInvestmentStore } from '../investmentStore';
import { useTagStore } from '../tagStore';

const mocked = api as unknown as Record<string, jest.Mock>;
const status = (key: ListKey) => listLoadStatus(useListLoads.getState()[key], 'acc-1');
const settle = () => new Promise((r) => setTimeout(r, 0));

const HOLDING = {
  id: 'srv-1',
  clientId: 'dev-1',
  accountId: 'acc-1',
  quantity: '2.5',
  averageCostBasis: '100',
  totalInvested: '250',
  isDeleted: false,
  asset: { id: 'as-1', symbol: 'VWCE', name: 'All-World', type: 'etf', currentPrice: '110.5', priceCurrency: 'EUR' },
};

beforeEach(() => {
  clearListLoads();
  useInvestmentStore.getState().reset();
  useTagStore.getState().reset();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('investments on web', () => {
  it("shows the server's holdings with numbers, not strings", async () => {
    mocked.getPortfolioHoldings.mockResolvedValue([HOLDING]);
    await useInvestmentStore.getState().loadHoldings();
    const [holding] = useInvestmentStore.getState().holdings;
    expect(holding).toMatchObject({ id: 'srv-1', serverId: 'srv-1', quantity: 2.5, totalInvested: 250 });
    expect(holding.asset?.currentPrice).toBe(110.5);
    expect(status('holdings')).toBe('ready');
  });

  it('tells an empty portfolio from a failed load', async () => {
    mocked.getPortfolioHoldings.mockRejectedValueOnce(new Error('500'));
    await useInvestmentStore.getState().loadHoldings();
    expect(status('holdings')).toBe('failed');
    mocked.getPortfolioHoldings.mockResolvedValueOnce([]);
    await useInvestmentStore.getState().loadHoldings();
    expect(status('holdings')).toBe('ready');
    expect(useInvestmentStore.getState().holdings).toEqual([]);
  });

  it("shows the server's transactions and leaves them unknown after a failure", async () => {
    mocked.getInvestmentTransactions.mockRejectedValueOnce(new Error('500'));
    await useInvestmentStore.getState().loadTransactions('srv-1');
    expect(useInvestmentStore.getState().transactions['srv-1']).toBeUndefined();
    expect(useInvestmentStore.getState().error).toBe('500');
    mocked.getInvestmentTransactions.mockResolvedValueOnce([
      { id: 't-1', holdingId: 'srv-1', quantity: '1', pricePerUnit: '10', totalAmount: '10', fee: '0', date: '2026-11-01' },
    ]);
    await useInvestmentStore.getState().loadTransactions('srv-1');
    expect(useInvestmentStore.getState().transactions['srv-1'][0]).toMatchObject({ id: 't-1', quantity: 1 });
    expect(useInvestmentStore.getState().error).toBeNull();
  });
});

describe('a list kept in SQLite, on web', () => {
  it('is not known after the empty local read, only after the server', async () => {
    let answer: (rows: unknown[]) => void = () => undefined;
    mocked.getTags.mockReturnValueOnce(new Promise((r) => (answer = r)));
    await useTagStore.getState().loadTags();
    await settle();
    expect(status('tags')).toBe('loading');
    answer([]);
    await settle();
    expect(status('tags')).toBe('ready');
  });

  it('is failed when the server does not answer', async () => {
    mocked.getTags.mockRejectedValueOnce(new Error('offline'));
    await useTagStore.getState().loadTags();
    await settle();
    expect(status('tags')).toBe('failed');
  });
});
