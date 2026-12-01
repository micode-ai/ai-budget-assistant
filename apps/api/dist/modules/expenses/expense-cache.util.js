"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invalidateExpenseChatCache = invalidateExpenseChatCache;
const user_context_builder_service_1 = require("../ai/services/user-context-builder.service");
async function invalidateExpenseChatCache(cacheService, accountId) {
    if (!accountId)
        return;
    await Promise.all([
        cacheService.delByPrefix(`chat:get_expenses:${accountId}:`),
        cacheService.delByPrefix(`chat:get_budget_status:${accountId}:`),
        cacheService.delByPrefix(`chat:get_category_breakdown:${accountId}:`),
        cacheService.delByPrefix(`chat:get_deposit_total:${accountId}:`),
        cacheService.delByPrefix(`chat:get_discount_total:${accountId}:`),
        cacheService.delByPrefix(`chat:get_inflation_shield:${accountId}:`),
        cacheService.delByPrefix(`chart:${accountId}:`),
        cacheService.del((0, user_context_builder_service_1.ucKey)(accountId)),
    ]);
}
//# sourceMappingURL=expense-cache.util.js.map