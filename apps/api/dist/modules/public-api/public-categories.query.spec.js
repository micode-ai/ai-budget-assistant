"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const public_categories_query_1 = require("./public-categories.query");
describe('public category scope', () => {
    const prisma = {
        category: {
            findMany: jest.fn(async () => []),
            findFirst: jest.fn(async () => null),
        },
    };
    beforeEach(() => jest.clearAllMocks());
    it('is account-owned, live, expense type — no global system rows', () => {
        expect((0, public_categories_query_1.publicCategoryWhere)('acc-1')).toEqual({ accountId: 'acc-1', type: 'expense', isDeleted: false });
    });
    it('income type swaps only the type filter', () => {
        expect((0, public_categories_query_1.publicCategoryWhere)('a', 'income')).toEqual({ accountId: 'a', type: 'income', isDeleted: false });
        expect((0, public_categories_query_1.publicCategoryWhere)('a')).toEqual({ accountId: 'a', type: 'expense', isDeleted: false });
    });
    it('list and check take the type', async () => {
        await (0, public_categories_query_1.listPublicCategories)(prisma, 'a', 'income');
        await (0, public_categories_query_1.isPublicCategory)(prisma, 'a', 'c-1', 'income');
        expect(prisma.category.findMany.mock.calls[0][0].where.type).toBe('income');
        expect(prisma.category.findFirst.mock.calls[0][0].where.type).toBe('income');
    });
    it('the list and the write check filter by the identical predicate', async () => {
        await (0, public_categories_query_1.listPublicCategories)(prisma, 'acc-1');
        await (0, public_categories_query_1.isPublicCategory)(prisma, 'acc-1', 'c-1');
        const listWhere = prisma.category.findMany.mock.calls[0][0].where;
        const { id, ...checkWhere } = prisma.category.findFirst.mock.calls[0][0].where;
        expect(id).toBe('c-1');
        expect(checkWhere).toEqual(listWhere);
    });
    it('isPublicCategory is true only for a row the predicate matches', async () => {
        expect(await (0, public_categories_query_1.isPublicCategory)(prisma, 'acc-1', 'c-1')).toBe(false);
        prisma.category.findFirst.mockResolvedValueOnce({ id: 'c-1' });
        expect(await (0, public_categories_query_1.isPublicCategory)(prisma, 'acc-1', 'c-1')).toBe(true);
    });
});
//# sourceMappingURL=public-categories.query.spec.js.map