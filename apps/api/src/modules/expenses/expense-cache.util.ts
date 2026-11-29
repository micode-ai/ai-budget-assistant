import { CacheService } from '../../common/cache/cache.service';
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
    cacheService.delByPrefix(`chat:get_expenses:${accountId}:`),
    cacheService.delByPrefix(`chat:get_budget_status:${accountId}:`),
    cacheService.delByPrefix(`chat:get_category_breakdown:${accountId}:`),
    // Reads `Expense.depositAmount` — the returnable-packaging deposit — which
    // a receipt scan writes, so it goes stale on exactly the same events.
    cacheService.delByPrefix(`chat:get_deposit_total:${accountId}:`),
    // Reads `Expense.discountAmount` — same reasoning, a receipt scan writes it.
    cacheService.delByPrefix(`chat:get_discount_total:${accountId}:`),
    // The AI-chat layer caches the shield tool result in FRONT of getShield, so
    // the internal `shield:` bust (post-create block) isn't enough on the chat
    // surface — bust the chat-layer shield cache on every expense mutation too.
    cacheService.delByPrefix(`chat:get_inflation_shield:${accountId}:`),
    // Cached analytics chart PNGs (bots / AI chart tool) read the same expense rows.
    cacheService.delByPrefix(`chart:${accountId}:`),
    cacheService.del(ucKey(accountId)),
  ]);
}
