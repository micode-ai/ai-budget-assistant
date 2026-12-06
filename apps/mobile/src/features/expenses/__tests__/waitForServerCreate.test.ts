type Row = { id: string; serverId?: string; syncStatus: string };
let mockState: { expenses: Row[] } = { expenses: [] };
const mockListeners = new Set<() => void>();

jest.mock('@/stores/expenseStore', () => ({
  useExpenseStore: {
    getState: () => mockState,
    subscribe: (fn: () => void) => {
      mockListeners.add(fn);
      return () => mockListeners.delete(fn);
    },
  },
}));

import { waitForServerCreate } from '../waitForServerCreate';

const setRows = (rows: Row[]) => {
  mockState = { expenses: rows };
  mockListeners.forEach((fn) => fn());
};

describe('waitForServerCreate', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockListeners.clear();
    mockState = { expenses: [] };
  });
  afterEach(() => jest.useRealTimers());

  it('resolves at once with the server PK when the create already landed', async () => {
    setRows([{ id: 'c1', serverId: 's1', syncStatus: 'synced' }]);
    await expect(waitForServerCreate('c1')).resolves.toBe('s1');
  });

  it('waits while the push is in flight, then resolves with the server PK', async () => {
    setRows([{ id: 'c1', syncStatus: 'synced' }]);
    const p = waitForServerCreate('c1');
    setRows([{ id: 'c1', serverId: 's1', syncStatus: 'synced' }]);
    await expect(p).resolves.toBe('s1');
    expect(mockListeners.size).toBe(0);
  });

  it('resolves null when the push failed and the row went back to pending', async () => {
    setRows([{ id: 'c1', syncStatus: 'synced' }]);
    const p = waitForServerCreate('c1');
    setRows([{ id: 'c1', syncStatus: 'pending' }]);
    await expect(p).resolves.toBeNull();
  });

  it('resolves null on timeout', async () => {
    setRows([{ id: 'c1', syncStatus: 'synced' }]);
    const p = waitForServerCreate('c1', 1000);
    jest.advanceTimersByTime(1000);
    await expect(p).resolves.toBeNull();
    expect(mockListeners.size).toBe(0);
  });

  it('resolves null for an unknown row', async () => {
    await expect(waitForServerCreate('nope')).resolves.toBeNull();
  });
});
