/**
 * H8 ("record a mirror pair as a transfer") deletes two money records once the transfer exists, so
 * it needs to KNOW the server accepted the transfer. `addTransferAwaited` answers that, and on any
 * non-acceptance it takes the local transfer back out — memory and SQLite — so the transfer queue
 * never pushes a transfer the user was told was not recorded.
 */
// An in-memory account_transfers table, so a concurrent queue flush reads what this action wrote.
const mockDb = new Map<string, Record<string, unknown>>();
jest.mock('@/db/accountTransferRepository', () => ({
  insertTransfer: jest.fn(async (t: Record<string, unknown>) => {
    mockDb.set(t.id as string, { ...t });
  }),
  updateTransferInDb: jest.fn().mockResolvedValue(undefined),
  softDeleteTransfer: jest.fn().mockResolvedValue(undefined),
  setTransferServerId: jest.fn(async (id: string, serverId: string) => {
    const row = mockDb.get(id);
    if (row) row.serverId = serverId;
  }),
  setTransferSyncStatus: jest.fn(async (id: string, status: string) => {
    const row = mockDb.get(id);
    if (row) row.syncStatus = status;
  }),
  loadPendingTransfers: jest.fn(async () => [...mockDb.values()].filter((r) => r.syncStatus === 'pending')),
}));

jest.mock('@/db/incomeRepository', () => ({
  insertIncome: jest.fn().mockResolvedValue(undefined),
  softDeleteIncomeInDb: jest.fn().mockResolvedValue(undefined),
  moveIncomeAccountInDb: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/services/api', () => ({
  api: {
    createAccountTransfer: jest.fn(),
    updateAccountTransfer: jest.fn(),
    deleteAccountTransfer: jest.fn(),
  },
}));

jest.mock('../authStore', () => ({
  useAuthStore: { getState: () => ({ user: { id: 'u1' } }) },
}));

jest.mock('../incomeStore', () => ({
  useIncomeStore: { getState: () => ({ loadIncomes: jest.fn().mockResolvedValue(undefined) }) },
}));

import type { AccountTransfer } from '@budget/shared-types';
import { addTransferAwaitedAction, syncPendingTransfersAction } from '../accountTransferActions';
import { insertTransfer, softDeleteTransfer } from '@/db/accountTransferRepository';
import { insertIncome } from '@/db/incomeRepository';
import { api } from '@/services/api';

function makeStore() {
  let state: { transfers: AccountTransfer[]; walletSummary: unknown[] } = { transfers: [], walletSummary: [] };
  const set = (u: unknown) => {
    const patch = typeof u === 'function' ? (u as (s: typeof state) => Partial<typeof state>)(state) : u;
    state = { ...state, ...(patch as Partial<typeof state>) };
  };
  const get = () => ({ ...state, computeWalletSummary: jest.fn().mockResolvedValue([]) });
  return { set, get, state: () => state };
}

const input = {
  fromAccountId: 'A',
  fromCurrency: 'PLN' as const,
  fromAmount: 250,
  toAccountId: 'B',
  toCurrency: 'PLN' as const,
  toAmount: 250,
  exchangeRate: 1,
  date: new Date(2026, 10, 20),
  countAsIncome: false,
};

describe('addTransferAwaitedAction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.clear();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('saved: written once, as synced with the server PK', async () => {
    (api.createAccountTransfer as jest.Mock).mockResolvedValue({ id: 'srv-9' });
    const s = makeStore();
    const r = await addTransferAwaitedAction(s.set as never, s.get as never, input);
    expect(r).toEqual({ status: 'saved' });
    const [row] = s.state().transfers;
    expect(row.serverId).toBe('srv-9');
    expect(row.syncStatus).toBe('synced');
    expect(mockDb.get(row.id)).toMatchObject({ serverId: 'srv-9', syncStatus: 'synced', isDeleted: false });
  });

  it('nothing reaches SQLite while the request is in flight', async () => {
    let inFlight: number | null = null;
    (api.createAccountTransfer as jest.Mock).mockImplementationOnce(async () => {
      inFlight = mockDb.size;
      return { id: 'srv-1' };
    });
    const s = makeStore();
    await addTransferAwaitedAction(s.set as never, s.get as never, input);
    expect(inFlight).toBe(0);
  });

  it('offline (no status): failed, the row leaves memory and only a pending tombstone is written', async () => {
    (api.createAccountTransfer as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'));
    const s = makeStore();
    const r = await addTransferAwaitedAction(s.set as never, s.get as never, input);
    expect(r).toEqual({ status: 'failed' });
    expect(s.state().transfers).toHaveLength(0);
    const [row] = [...mockDb.values()];
    expect(row).toMatchObject({ isDeleted: true, syncStatus: 'pending' });
    expect(softDeleteTransfer).not.toHaveBeenCalled();
    // A failed offline push is expected: never console.error (LogBox).
    expect(console.warn).toHaveBeenCalled();
  });

  it('rejected (4xx): failed and rolled back the same way', async () => {
    (api.createAccountTransfer as jest.Mock).mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
    const s = makeStore();
    expect(await addTransferAwaitedAction(s.set as never, s.get as never, input)).toEqual({ status: 'failed' });
    expect(s.state().transfers).toHaveLength(0);
    expect([...mockDb.values()][0]).toMatchObject({ isDeleted: true });
  });

  it('a queue flush running during a rejected create never pushes a create, and the tombstone is never marked synced before its delete', async () => {
    const s = makeStore();
    let flushPushedCreate = false;
    (api.createAccountTransfer as jest.Mock).mockImplementationOnce(async () => {
      // useTransferQueueAutoFlush firing (offline→online, foreground) mid-request.
      (api.createAccountTransfer as jest.Mock).mockImplementation(async () => {
        flushPushedCreate = true;
        return { id: 'srv-dup' };
      });
      await syncPendingTransfersAction(s.set as never, s.get as never, 'A');
      throw new TypeError('Failed to fetch');
    });
    (api.deleteAccountTransfer as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'));

    expect(await addTransferAwaitedAction(s.set as never, s.get as never, input)).toEqual({ status: 'failed' });
    expect(flushPushedCreate).toBe(false);
    const [tomb] = [...mockDb.values()];
    expect(tomb).toMatchObject({ isDeleted: true, syncStatus: 'pending' });

    // A later flush only ever deletes it (by the local id, which the server resolves as clientId).
    await syncPendingTransfersAction(s.set as never, s.get as never, 'A');
    expect(flushPushedCreate).toBe(false);
    expect(api.deleteAccountTransfer).toHaveBeenCalledWith(tomb.id);
    expect(tomb.syncStatus).toBe('pending'); // offline: the delete stays queued
  });

  it('a counted-as-income transfer writes its linked income only once saved', async () => {
    (api.createAccountTransfer as jest.Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const s = makeStore();
    await addTransferAwaitedAction(s.set as never, s.get as never, { ...input, countAsIncome: true });
    expect(insertIncome).not.toHaveBeenCalled();

    (api.createAccountTransfer as jest.Mock).mockResolvedValueOnce({ id: 'srv-2' });
    await addTransferAwaitedAction(s.set as never, s.get as never, { ...input, countAsIncome: true });
    expect(insertIncome).toHaveBeenCalledWith(expect.objectContaining({ syncStatus: 'synced' }));
  });
});
