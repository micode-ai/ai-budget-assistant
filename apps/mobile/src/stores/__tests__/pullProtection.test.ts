import { keepUnsentInMemory, protectedRowIds, settlePush, truncatedBefore } from '../pullProtection';

const row = (id: string, syncStatus: string, updatedAt = 1) => ({ id, syncStatus, updatedAt });

describe('protectedRowIds', () => {
  it('protects unsent and refused rows, and leaves settled ones to the server', () => {
    const now = [row('a', 'synced'), row('b', 'pending'), row('c', 'error')];
    expect([...protectedRowIds(now, now)].sort()).toEqual(['b', 'c']);
  });

  it('protects a row pushed after the list was requested: the list holds its old values', () => {
    expect(protectedRowIds([row('a', 'pending')], [row('a', 'synced', 2)]).has('a')).toBe(true);
    expect(protectedRowIds([row('a', 'synced')], [row('a', 'synced', 2)]).has('a')).toBe(true);
  });

  it('lets the server restore a delete that was settled before the request', () => {
    expect(protectedRowIds([row('a', 'synced')], [row('a', 'synced')]).size).toBe(0);
  });
});

describe('truncatedBefore', () => {
  const data = [{ date: '2026-03-01' }, { date: '2026-02-01' }];
  it('is null for a complete list, and when the total is unknown', () => {
    expect(truncatedBefore({ data, pagination: { total: 2 } })).toBeNull();
    expect(truncatedBefore({ data })).toBeNull();
  });
  it('is the oldest returned date for a cut-off list', () => {
    expect(truncatedBefore({ data, pagination: { total: 3 } })).toBe(new Date('2026-02-01').getTime());
  });
});

describe('settlePush', () => {
  it('does not wait past the limit, and swallows a failure', async () => {
    await settlePush(new Promise(() => {}), undefined, 5);
    await settlePush(new Promise(() => {}), () => true);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await settlePush(Promise.reject(new Error('x')));
    warn.mockRestore();
  });
});

describe('keepUnsentInMemory', () => {
  it('keeps unsent rows over the server copy, and takes the server copy of the rest', () => {
    const server = [{ id: 'a', syncStatus: 'synced', v: 's' }, { id: 'b', syncStatus: 'synced', v: 's' }];
    const memory = [
      { id: 'a', syncStatus: 'pending', v: 'm' },
      { id: 'b', syncStatus: 'synced', v: 'm' },
      { id: 'new', syncStatus: 'pending', v: 'm' },
    ];
    const out = keepUnsentInMemory(server, memory, (r) => r.syncStatus !== 'synced');
    expect(out.map((r) => r.id + r.v).sort()).toEqual(['am', 'bs', 'newm']);
  });
});
