import { isUnreachableError, queuedFor, shouldAnnounce, type QueuedReceipt } from '../receiptQueue';

const item = (id: string, accountId: string, capturedAt: number, userId = 'u1'): QueuedReceipt => ({
  id,
  userId,
  accountId,
  capturedAt,
  files: [`${id}-0.jpg`],
});

describe('queuedFor', () => {
  const items = [item('b', 'a1', 2), item('other', 'a2', 1), item('a', 'a1', 1), item('x', 'a1', 1, 'u2')];

  it('shows one user and account, oldest first', () => {
    expect(queuedFor(items, 'u1', 'a1').map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('shows nothing before both are known', () => {
    expect(queuedFor(items, undefined, 'a1')).toEqual([]);
    expect(queuedFor(items, 'u1', null)).toEqual([]);
  });
});

describe('isUnreachableError', () => {
  it('accepts a rejected fetch on native and web', () => {
    for (const message of ['Network request failed', 'Failed to fetch', 'Load failed']) {
      expect(isUnreachableError(new TypeError(message))).toBe(true);
    }
  });

  it('accepts a gateway that cannot reach the API', () => {
    expect(isUnreachableError(Object.assign(new Error('HTTP 502'), { status: 502 }))).toBe(true);
  });

  it('rejects what the server or the app decided', () => {
    expect(isUnreachableError(Object.assign(new Error('limit'), { status: 403 }))).toBe(false);
    expect(isUnreachableError(Object.assign(new Error('boom'), { status: 500 }))).toBe(false);
    expect(isUnreachableError(new Error('Network unavailable in demo account'))).toBe(false);
    expect(isUnreachableError(new TypeError('undefined is not a function'))).toBe(false);
  });
});

describe('shouldAnnounce', () => {
  const base = { pending: [item('a', 'a1', 200)], status: 'online' as const, wasOffline: false, launchedAt: 100 };

  it('waits for a connection', () => {
    expect(shouldAnnounce({ ...base, status: 'offline', wasOffline: true })).toBe(false);
    expect(shouldAnnounce({ ...base, status: 'unknown', wasOffline: true })).toBe(false);
  });

  it('speaks when the connection returns', () => {
    expect(shouldAnnounce({ ...base, wasOffline: true })).toBe(true);
  });

  it('stays quiet right after a photo is queued, before offline is detected', () => {
    expect(shouldAnnounce(base)).toBe(false);
  });

  it('speaks about receipts left from an earlier launch', () => {
    expect(shouldAnnounce({ ...base, launchedAt: 300 })).toBe(true);
  });

  it('says nothing with nothing pending', () => {
    expect(shouldAnnounce({ ...base, pending: [], wasOffline: true })).toBe(false);
  });
});
