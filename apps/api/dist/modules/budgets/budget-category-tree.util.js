"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadExpenseCategoryTree = loadExpenseCategoryTree;
async function loadExpenseCategoryTree(prisma, accountId) {
    const rows = await prisma.category.findMany({
        where: { accountId, type: 'expense' },
        select: { id: true, parentId: true, isDeleted: true, name: true, color: true },
    });
    return rows ?? [];
}
//# sourceMappingURL=budget-category-tree.util.js.map