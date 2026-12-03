import { CacheService } from './cache.service';

/**
 * Versioned keys for the AI chat read-tool cache (`executeWithCache`).
 *
 * Invalidation used to be one `delByPrefix` (a full-keyspace SCAN) per tool on every expense write.
 * Now each account has a version counter `chat:ver:{accountId}`; every cached result key embeds the
 * version it was written under, and invalidating is ONE `INCR`. Keys written under an older version
 * are never read again and expire by their own TTL.
 *
 * Redis down: `getChatCacheVersion` reads 0 and `bumpChatCacheVersion` is a no-op, exactly as
 * `CacheService` degrades everywhere else (get/set also fail, so nothing stale can be served).
 */
const VERSION_TTL_SEC = 30 * 24 * 3600; // far above the 10 min result TTL; refreshed on every bump

export const chatVersionKey = (accountId: string) => `chat:ver:${accountId}`;

export async function getChatCacheVersion(cache: CacheService, accountId: string): Promise<number> {
  const v = await cache.get<number>(chatVersionKey(accountId));
  return typeof v === 'number' ? v : 0;
}

export async function bumpChatCacheVersion(cache: CacheService, accountId: string): Promise<void> {
  if (!accountId) return;
  await cache.incr(chatVersionKey(accountId), VERSION_TTL_SEC);
}

/** The ONE place a chat read-cache key is built. `baseCurrency` stays in the key (per-user display currency). */
export function buildChatCacheKey(
  actionType: string,
  accountId: string,
  version: number,
  baseCurrency: string | undefined,
  argsJson: string,
): string {
  return `chat:${actionType}:${accountId}:v${version}:${baseCurrency || '-'}:${argsJson}`;
}
