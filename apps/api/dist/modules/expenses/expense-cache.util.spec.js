"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const expense_cache_util_1 = require("./expense-cache.util");
function makeCache() {
    const delByPrefix = jest.fn().mockResolvedValue(undefined);
    const del = jest.fn().mockResolvedValue(undefined);
    return { cache: { delByPrefix, del }, delByPrefix, del };
}
const prefixes = async (accountId = 'a1') => {
    const { cache, delByPrefix } = makeCache();
    await (0, expense_cache_util_1.invalidateExpenseChatCache)(cache, accountId);
    return delByPrefix.mock.calls.map((c) => String(c[0]));
};
describe('invalidateExpenseChatCache', () => {
    it('busts every expense-reading chat tool for the account', async () => {
        expect(await prefixes()).toEqual(expect.arrayContaining([
            'chat:get_expenses:a1:',
            'chat:get_budget_status:a1:',
            'chat:get_category_breakdown:a1:',
            'chat:get_inflation_shield:a1:',
            'chat:get_deposit_total:a1:',
            'chat:get_discount_total:a1:',
            'chart:a1:',
        ]));
    });
    it('also drops the cached user context the system prompt is built from', async () => {
        const { cache, del } = makeCache();
        await (0, expense_cache_util_1.invalidateExpenseChatCache)(cache, 'a1');
        expect(del).toHaveBeenCalledWith('uc:a1');
    });
    it('does nothing without an account, rather than busting every account', async () => {
        const { cache, delByPrefix, del } = makeCache();
        await (0, expense_cache_util_1.invalidateExpenseChatCache)(cache, '');
        expect(delByPrefix).not.toHaveBeenCalled();
        expect(del).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=expense-cache.util.spec.js.map