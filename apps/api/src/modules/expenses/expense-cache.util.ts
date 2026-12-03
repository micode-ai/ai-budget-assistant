import { CacheService } from '../../common/cache/cache.service';
import { bumpChatCacheVersion } from '../../common/cache/chat-cache-key';
import { ucKey } from '../ai/services/user-context-builder.service';

/**
 * Invalidate every chat tool result cached for this account. Touched on any
 * expense mutation since `get_expenses`, `get_budget_status`, and
 * `get_category_breakdown` all read from the expense table.
 *
 * Shared by ExpensesService, ExpenseBulkService, and ExpenseCrossAccountService —
 * all three mutate the `expenses` table and must bust the same cache keys.
 */
export async function invalidateExpenseChatCache(cacheService: CacheService, accountId: string): Promise<void> {
  if (!accountId) return;
  await Promise.all([
    // One INCR orphans every versioned `chat:{tool}:{accountId}:v{n}:…` result for this account
    // (get_expenses, get_budget_status, get_category_breakdown, get_deposit_total,
    // get_discount_total, get_inflation_shield, …). A new cached chat read tool needs NOTHING here:
    // it is covered as soon as its key is built through `buildChatCacheKey`.
    bumpChatCacheVersion(cacheService, accountId),
    // Cached analytics chart PNGs (bots / AI chart tool) read the same expense rows.
    cacheService.delByPrefix(`chart:${accountId}:`),
    cacheService.del(ucKey(accountId)),
  ]);
}
