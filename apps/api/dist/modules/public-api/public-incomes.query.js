"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PUBLIC_INCOME_SELECT = void 0;
exports.listPublicIncomes = listPublicIncomes;
exports.getPublicIncome = getPublicIncome;
exports.listPublicIncomeChanges = listPublicIncomeChanges;
const public_expense_dto_1 = require("./dto/public-expense.dto");
const list_feed_util_1 = require("./list-feed.util");
const public_api_error_1 = require("./public-api-error");
exports.PUBLIC_INCOME_SELECT = {
    id: true,
    amount: true,
    currencyCode: true,
    date: true,
    description: true,
    notes: true,
    source: true,
    isDebt: true,
    isDebtRepayment: true,
    isSplitReceivable: true,
    createdAt: true,
    updatedAt: true,
    category: { select: { id: true, name: true } },
    linkedTransfer: { select: { id: true } },
    createdByOAuthClient: { select: { clientId: true, name: true } },
    incomeTags: {
        where: { isDeleted: false, tag: { isDeleted: false } },
        orderBy: { createdAt: 'asc' },
        select: { tag: { select: { id: true, name: true } } },
    },
    projectIncomes: {
        where: { isDeleted: false, project: { isDeleted: false } },
        orderBy: { createdAt: 'asc' },
        take: 1,
        select: { project: { select: { id: true, name: true } } },
    },
};
const _assertFeeds = true;
void _assertFeeds;
async function listPublicIncomes(prisma, accountId, q) {
    const limit = q.limit ?? public_expense_dto_1.PUBLIC_EXPENSES_DEFAULT_LIMIT;
    const where = { accountId, isDeleted: false };
    const and = [];
    const date = (0, list_feed_util_1.dateRangeFilter)(q.date_from, q.date_to);
    if (date)
        where.date = date;
    if (q.category_id)
        where.categoryId = q.category_id;
    if (q.project_id)
        where.projectIncomes = { some: { projectId: q.project_id, isDeleted: false } };
    if (q.search)
        and.push((0, list_feed_util_1.descriptionSearchWhere)(q.search));
    if (q.cursor !== undefined)
        and.push((0, list_feed_util_1.listCursorWhere)(q.cursor));
    if (and.length > 0)
        where.AND = and;
    const fetched = await prisma.income.findMany({
        where,
        select: exports.PUBLIC_INCOME_SELECT,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        take: limit + 1,
    });
    const { page, hasMore, nextCursor } = (0, list_feed_util_1.listPage)(fetched, limit);
    return { rows: page, nextCursor, hasMore };
}
async function getPublicIncome(prisma, accountId, id) {
    const row = await prisma.income.findFirst({
        where: { id, accountId, isDeleted: false },
        select: exports.PUBLIC_INCOME_SELECT,
    });
    if (!row)
        throw new public_api_error_1.PublicApiError(404, 'not_found', 'Income not found.');
    return row;
}
const PUBLIC_INCOME_CHANGES_SELECT = {
    ...exports.PUBLIC_INCOME_SELECT,
    isDeleted: true,
};
async function listPublicIncomeChanges(prisma, accountId, q) {
    const limit = q.limit ?? public_expense_dto_1.PUBLIC_CHANGES_DEFAULT_LIMIT;
    const after = q.cursor !== undefined ? (0, list_feed_util_1.feedAfterWhere)(q.cursor) : undefined;
    const settledBefore = await (0, list_feed_util_1.feedHorizon)(prisma);
    const where = { accountId, updatedAt: { lte: settledBefore } };
    if (after)
        where.AND = [after];
    const fetched = await prisma.income.findMany({
        where,
        select: PUBLIC_INCOME_CHANGES_SELECT,
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
        take: limit + 1,
    });
    const { page, hasMore, nextCursor } = (0, list_feed_util_1.feedPage)(fetched, limit, q.cursor);
    const changes = page.map((r) => {
        if (r.isDeleted)
            return { type: 'delete', id: r.id, deletedAt: r.updatedAt };
        const { isDeleted: _d, ...row } = r;
        return { type: 'upsert', row };
    });
    return { changes, nextCursor, hasMore };
}
//# sourceMappingURL=public-incomes.query.js.map