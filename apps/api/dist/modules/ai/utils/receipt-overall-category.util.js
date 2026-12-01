"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reconcileReceiptCategory = reconcileReceiptCategory;
function reconcileReceiptCategory(input) {
    const modelPick = { categoryId: input.model.categoryId ?? null, categorySuggestion: input.model.name ?? null };
    if (input.ruleCategoryId)
        return { categoryId: input.ruleCategoryId, categorySuggestion: modelPick.categorySuggestion };
    if (input.groups.length === 0)
        return modelPick;
    const largest = input.groups.reduce((a, b) => (b.amount > a.amount ? b : a));
    if (largest.categoryId === null)
        return { categoryId: null, categorySuggestion: largest.categoryName };
    const agrees = input.groups.some((g) => g.categoryId !== null && g.categoryId === modelPick.categoryId);
    if (agrees)
        return modelPick;
    return { categoryId: largest.categoryId, categorySuggestion: largest.categoryName };
}
//# sourceMappingURL=receipt-overall-category.util.js.map