import type { ContextHintsResponse } from '@budget/shared-types';
import {
  contextHintsSettled,
  invalidateContextHints,
  loadContextHints,
  selectContextHints,
  useContextHintsSession,
} from '../contextHintsLoader';

const PARAMS = { from: '2026-12-01', to: '2026-12-31', exclude: [] };
const resp = (accountId: string): ContextHintsResponse => ({
  accountId,
  similarCategories: [{ sourceId: 's', targetId: 't', reason: 'sameName', sharedMerchants: [] }],
  otherAccountsActive: true,
  recurringCandidates: [],
  unusedCategories: [],
  mirrorPairs: [],
  currentAccountHasTransactions: false,
  otherAccountsHaveTransactions: false,
  otherAccountMerchants: [],
});
const current = (id: string | null) => selectContextHints(useContextHintsSession.getState().byAccount, id);

beforeEach(() => invalidateContextHints());

describe('contextHintsLoader', () => {
  it('fills the wave-2 fields an older API or cached answer lacks', async () => {
    const legacy = { accountId: 'A', similarCategories: [], otherAccountsActive: true } as unknown as ContextHintsResponse;
    await loadContextHints('A', PARAMS, async () => legacy);
    expect(current('A')).toEqual({
      accountId: 'A',
      similarCategories: [],
      otherAccountsActive: true,
      recurringCandidates: [],
      unusedCategories: [],
      mirrorPairs: [],
      currentAccountHasTransactions: false,
      otherAccountsHaveTransactions: false,
      otherAccountMerchants: [],
    });
  });


  it('drops a response whose accountId is not the current account', async () => {
    // Asked for A; the server answered for B (the header moved with an account switch).
    await loadContextHints('A', PARAMS, async () => resp('B'));
    expect(current('A')).toBeNull();
    expect(current('B')).toBeNull();

    // A's request in flight, user switches to B: A's answer is stored under A only.
    let release!: (r: ContextHintsResponse) => void;
    const pending = loadContextHints('A', PARAMS, () => new Promise((r) => { release = r; }));
    release(resp('A'));
    await pending;
    expect(current('B')).toBeNull();
    expect(current('A')?.accountId).toBe('A');

    // A stored entry stamped with another account is never returned for the asked one.
    expect(selectContextHints({ B: resp('A') }, 'B')).toBeNull();
  });

  it('does not refetch for the same account in a session', async () => {
    const fetcher = jest.fn(async (id: string) => resp(id));
    await loadContextHints('A', PARAMS, fetcher);
    await loadContextHints('A', PARAMS, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await loadContextHints('B', PARAMS, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);

    invalidateContextHints();
    expect(current('A')).toBeNull();
    await loadContextHints('A', PARAMS, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('shows nothing after a failed load and does not retry it this session', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const err = jest.spyOn(console, 'error');
    const fetcher = jest.fn(async () => { throw new TypeError('Failed to fetch'); });
    await loadContextHints('A', PARAMS, fetcher);
    await loadContextHints('A', PARAMS, fetcher);
    expect(current('A')).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
    expect(err).not.toHaveBeenCalled();
    warn.mockRestore();
    err.mockRestore();
  });

  it('drops an answer that lands after invalidation', async () => {
    let release!: (r: ContextHintsResponse) => void;
    const pending = loadContextHints('A', PARAMS, () => new Promise((r) => { release = r; }));
    invalidateContextHints();
    release(resp('A'));
    await pending;
    expect(current('A')).toBeNull();
  });

  it('settles when answered or failed for the asked account, and an invalidate clears both', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const settled = (id: string | null) => contextHintsSettled(useContextHintsSession.getState(), id);
    expect(settled('A')).toBe(false);
    expect(settled(null)).toBe(false);

    await loadContextHints('A', PARAMS, async () => resp('A'));
    expect(settled('A')).toBe(true);

    await loadContextHints('B', PARAMS, async () => { throw new TypeError('Failed to fetch'); });
    expect(settled('B')).toBe(true); // a failure never blocks a waiting caller

    // Answered for another account: dropped, but the wait ends (nothing re-asks on its own).
    await loadContextHints('C', PARAMS, async () => resp('D'));
    expect(settled('C')).toBe(true);
    expect(current('C')).toBeNull();

    invalidateContextHints();
    expect(settled('A')).toBe(false);
    expect(settled('B')).toBe(false);
    expect(settled('C')).toBe(false);
    warn.mockRestore();
  });

  it('a wrong-stamp or empty response settles the asked account without storing anything', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const settled = (id: string) => contextHintsSettled(useContextHintsSession.getState(), id);
    await loadContextHints('A', PARAMS, async () => resp('B'));
    expect(settled('A')).toBe(true);
    expect(current('A')).toBeNull();
    expect(settled('B')).toBe(false);
    await loadContextHints('E', PARAMS, async () => null as unknown as ContextHintsResponse);
    expect(settled('E')).toBe(true);
    expect(current('E')).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('asks again for the same account when the range or the exclude list changes', async () => {
    const fetcher = jest.fn(async (id: string) => resp(id));
    await loadContextHints('A', PARAMS, fetcher);
    await loadContextHints('A', { ...PARAMS }, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    // Month rollover in a long session.
    await loadContextHints('A', { ...PARAMS, from: '2027-01-01', to: '2027-01-31' }, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
    // Exclude order does not matter, its content does.
    await loadContextHints('A', { ...PARAMS, from: '2027-01-01', to: '2027-01-31', exclude: ['x', 'y'] }, fetcher);
    await loadContextHints('A', { ...PARAMS, from: '2027-01-01', to: '2027-01-31', exclude: ['y', 'x'] }, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('hides the old range answer once a new range is asked, and drops a late old answer', async () => {
    await loadContextHints('A', PARAMS, async () => resp('A'));
    expect(current('A')).not.toBeNull();

    let releaseNew!: (r: ContextHintsResponse) => void;
    const next = { ...PARAMS, from: '2027-01-01', to: '2027-01-31' };
    const pendingNew = loadContextHints('A', next, () => new Promise((r) => { releaseNew = r; }));
    // The old range's answer is no longer the answer for the account.
    expect(current('A')).toBeNull();
    expect(contextHintsSettled(useContextHintsSession.getState(), 'A')).toBe(false);
    releaseNew({ ...resp('A'), otherAccountsActive: false });
    await pendingNew;
    expect(current('A')?.otherAccountsActive).toBe(false);
  });

  it('drops an in-flight answer for a range that has since been replaced', async () => {
    let releaseOld!: (r: ContextHintsResponse) => void;
    const pendingOld = loadContextHints('A', PARAMS, () => new Promise((r) => { releaseOld = r; }));
    const next = { ...PARAMS, from: '2027-01-01', to: '2027-01-31' };
    await loadContextHints('A', next, async () => ({ ...resp('A'), otherAccountsActive: false }));
    releaseOld(resp('A'));
    await pendingOld;
    expect(current('A')?.otherAccountsActive).toBe(false);
  });
});
