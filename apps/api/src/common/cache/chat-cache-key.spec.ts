import { buildChatCacheKey, bumpChatCacheVersion, getChatCacheVersion } from './chat-cache-key';

describe('chat cache version keys', () => {
  it('reads a missing version as 0 (also what an outage looks like)', async () => {
    const cache: any = { get: jest.fn().mockResolvedValue(null) };
    expect(await getChatCacheVersion(cache, 'a1')).toBe(0);
    expect(cache.get).toHaveBeenCalledWith('chat:ver:a1');
  });

  it('reads the stored version', async () => {
    const cache: any = { get: jest.fn().mockResolvedValue(7) };
    expect(await getChatCacheVersion(cache, 'a1')).toBe(7);
  });

  it('bumps with one INCR and refreshes a long TTL', async () => {
    const cache: any = { incr: jest.fn().mockResolvedValue(8) };
    await bumpChatCacheVersion(cache, 'a1');
    expect(cache.incr).toHaveBeenCalledWith('chat:ver:a1', expect.any(Number));
  });

  it('never bumps without an account', async () => {
    const cache: any = { incr: jest.fn() };
    await bumpChatCacheVersion(cache, '');
    expect(cache.incr).not.toHaveBeenCalled();
  });

  it('puts the version and the base currency in the key, so a bump orphans every old key', () => {
    const k0 = buildChatCacheKey('get_expenses', 'a1', 0, 'PLN', '{}');
    const k1 = buildChatCacheKey('get_expenses', 'a1', 1, 'PLN', '{}');
    expect(k0).toBe('chat:get_expenses:a1:v0:PLN:{}');
    expect(k1).not.toBe(k0);
    expect(buildChatCacheKey('get_expenses', 'a1', 1, undefined, '{}')).toBe('chat:get_expenses:a1:v1:-:{}');
  });
});
