"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EXCLUDE_SPLIT_RECEIVABLE = void 0;
exports.categoryOrSplitFilter = categoryOrSplitFilter;
exports.EXCLUDE_SPLIT_RECEIVABLE = { isSplitReceivable: false };
function categoryOrSplitFilter(categoryIds) {
    const ids = [...categoryIds];
    return {
        OR: [
            { categoryId: { in: ids } },
            { categorySplits: { some: { isDeleted: false, categoryId: { in: ids } } } },
        ],
    };
}
//# sourceMappingURL=expense-filters.js.map