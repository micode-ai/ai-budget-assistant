"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildItemCategoryMap = buildItemCategoryMap;
exports.resolveProposedSplits = resolveProposedSplits;
function buildItemCategoryMap(splits) {
    const map = new Map();
    for (const split of splits ?? []) {
        if (!split.categoryId)
            continue;
        for (const index of split.itemIndexes) {
            map.set(index, split.categoryId);
        }
    }
    return map;
}
async function resolveProposedSplits(splits, createCategory) {
    const createdByName = new Map();
    const resolved = [];
    for (const split of splits) {
        let categoryId = split.categoryId;
        if (!categoryId) {
            categoryId =
                createdByName.get(split.categoryName) ?? (await createCategory(split.categoryName)).id;
            createdByName.set(split.categoryName, categoryId);
        }
        resolved.push({
            categoryId,
            categoryName: split.categoryName,
            amount: split.amount,
            percentage: split.percentage,
            itemIndexes: split.itemIndexes,
        });
    }
    return resolved;
}
//# sourceMappingURL=receipt-split-items.js.map