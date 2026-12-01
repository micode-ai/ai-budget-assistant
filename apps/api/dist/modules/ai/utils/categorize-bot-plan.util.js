"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildBotSteps = buildBotSteps;
function buildBotSteps(response, categoryNamesById) {
    return response.groups
        .filter((g) => g.expenseIds.length > 0)
        .map((g) => {
        if (g.categoryId) {
            return {
                categoryId: g.categoryId,
                name: categoryNamesById.get(g.categoryId) ?? g.categoryId,
                isNew: false,
                expenseIds: [...g.expenseIds],
            };
        }
        return {
            categoryId: null,
            name: g.proposedName ?? '',
            isNew: true,
            expenseIds: [...g.expenseIds],
        };
    })
        .sort((a, b) => b.expenseIds.length - a.expenseIds.length);
}
//# sourceMappingURL=categorize-bot-plan.util.js.map