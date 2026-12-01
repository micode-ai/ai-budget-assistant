"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PUBLIC_CATEGORY_SELECT = void 0;
exports.publicCategoryWhere = publicCategoryWhere;
exports.listPublicCategories = listPublicCategories;
exports.isPublicCategory = isPublicCategory;
function publicCategoryWhere(accountId, type = 'expense') {
    return { accountId, type, isDeleted: false };
}
exports.PUBLIC_CATEGORY_SELECT = {
    id: true,
    name: true,
    parentId: true,
    icon: true,
    color: true,
    type: true,
};
function listPublicCategories(prisma, accountId, type = 'expense') {
    return prisma.category.findMany({
        where: publicCategoryWhere(accountId, type),
        select: exports.PUBLIC_CATEGORY_SELECT,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
}
async function isPublicCategory(prisma, accountId, categoryId, type = 'expense') {
    const row = await prisma.category.findFirst({
        where: { id: categoryId, ...publicCategoryWhere(accountId, type) },
        select: { id: true },
    });
    return row !== null;
}
//# sourceMappingURL=public-categories.query.js.map