import { invalidateExpenseChatCache } from './expense-cache.util';

/**
 * The chat's read tools are cached for 10 minutes under keys carrying a per-account VERSION
 * (`chat:ver:{accountId}`). Every expense mutation must bump it — one INCR orphans every tool's
 * cached result at once (so no per-tool list exists any more) — or the assistant keeps confidently
 * quoting a figure the app has already changed.
 */
function makeCache() {
  const delByPrefix = jest.fn().mockResolvedValue(undefined);
  const del = jest.fn().mockResolvedValue(undefined);
  const incr = jest.fn().mockResolvedValue(1);
  return { cache: { delByPrefix, del, incr } as any, delByPrefix, del, incr };
}

describe('invalidateExpenseChatCache', () => {
  it('bumps the per-account chat cache version with a single INCR and no chat-prefix SCAN', async () => {
    const { cache, incr, delByPrefix } = makeCache();
    await invalidateExpenseChatCache(cache, 'a1');
    expect(incr).toHaveBeenCalledTimes(1);
    expect(incr.mock.calls[0][0]).toBe('chat:ver:a1');
    const prefixes = delByPrefix.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(prefixes.some((p) => p.startsWith('chat:'))).toBe(false);
    // Bot/AI chart PNGs are cached 10 min and derive from the same rows.
    expect(prefixes).toContain('chart:a1:');
  });

  it('also drops the cached user context the system prompt is built from', async () => {
    const { cache, del } = makeCache();
    await invalidateExpenseChatCache(cache, 'a1');
    expect(del).toHaveBeenCalledWith('uc:a1');
  });

  it('does nothing without an account, rather than busting every account', async () => {
    const { cache, delByPrefix, del, incr } = makeCache();
    await invalidateExpenseChatCache(cache, '');
    expect(incr).not.toHaveBeenCalled();
    expect(delByPrefix).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });
});
