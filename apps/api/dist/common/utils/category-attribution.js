"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.attributeToCategories = attributeToCategories;
exports.attributableAmountForCategories = attributableAmountForCategories;
function liveSplits(expense) {
    const raw = expense.categorySplits ?? expense.splits;
    if (!Array.isArray(raw))
        return [];
    return raw.filter((split) => split.isDeleted !== true);
}
function attributeToCategories(expense) {
    const splits = liveSplits(expense);
    if (splits.length > 0) {
        return splits.map((split) => ({
            categoryId: split.categoryId ?? split.category?.id,
            categoryName: split.category?.name || 'Uncategorized',
            amount: Number(split.amount) || 0,
        }));
    }
    return [
        {
            categoryId: expense.categoryId ?? expense.category?.id,
            categoryName: expense.category?.name || 'Uncategorized',
            amount: Number(expense.amount) || 0,
        },
    ];
}
function attributableAmountForCategories(expense, categoryIds) {
    if (categoryIds.size === 0)
        return 0;
    let total = 0;
    for (const part of attributeToCategories(expense)) {
        if (part.categoryId && categoryIds.has(part.categoryId))
            total += part.amount;
    }
    return total;
}
//# sourceMappingURL=category-attribution.js.map