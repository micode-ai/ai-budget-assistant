"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PUBLIC_EXPENSE_DETAIL_SELECT = exports.PUBLIC_EXPENSE_SELECT = exports.utcDay = exports.START_CURSOR_PARTS = exports.PUBLIC_CHANGES_SAFETY_LAG_MS = exports.ISO_MS = exports.FEED_CURSOR_ID = exports.CURSOR_ID = void 0;
exports.listPublicExpenses = listPublicExpenses;
exports.getPublicExpense = getPublicExpense;
exports.listPublicExpenseChanges = listPublicExpenseChanges;
exports.getPublicReceipt = getPublicReceipt;
exports.attachReceiptFlags = attachReceiptFlags;
const receipt_content_type_1 = require("../receipt-split/helpers/receipt-content-type");
const public_expense_dto_1 = require("./dto/public-expense.dto");
const public_api_error_1 = require("./public-api-error");
const list_feed_util_1 = require("./list-feed.util");
var list_feed_util_2 = require("./list-feed.util");
Object.defineProperty(exports, "CURSOR_ID", { enumerable: true, get: function () { return list_feed_util_2.CURSOR_ID; } });
Object.defineProperty(exports, "FEED_CURSOR_ID", { enumerable: true, get: function () { return list_feed_util_2.FEED_CURSOR_ID; } });
Object.defineProperty(exports, "ISO_MS", { enumerable: true, get: function () { return list_feed_util_2.ISO_MS; } });
Object.defineProperty(exports, "PUBLIC_CHANGES_SAFETY_LAG_MS", { enumerable: true, get: function () { return list_feed_util_2.PUBLIC_CHANGES_SAFETY_LAG_MS; } });
Object.defineProperty(exports, "START_CURSOR_PARTS", { enumerable: true, get: function () { return list_feed_util_2.START_CURSOR_PARTS; } });
Object.defineProperty(exports, "utcDay", { enumerable: true, get: function () { return list_feed_util_2.utcDay; } });
exports.PUBLIC_EXPENSE_SELECT = {
    id: true,
    userId: true,
    amount: true,
    currencyCode: true,
    date: true,
    time: true,
    categoryId: true,
    description: true,
    merchant: true,
    notes: true,
    locationLat: true,
    locationLng: true,
    locationName: true,
    discountAmount: true,
    depositAmount: true,
    isDebt: true,
    isDebtRepayment: true,
    isSplitReceivable: true,
    isRecurring: true,
    source: true,
    createdAt: true,
    updatedAt: true,
    user: { select: { name: true } },
    createdByOAuthClient: { select: { clientId: true, name: true } },
    expenseTags: {
        where: { isDeleted: false, tag: { isDeleted: false } },
        orderBy: { createdAt: 'asc' },
        select: { tag: { select: { id: true, name: true } } },
    },
    projectExpenses: {
        where: { isDeleted: false, project: { isDeleted: false } },
        orderBy: { createdAt: 'asc' },
        take: 1,
        select: { project: { select: { id: true, name: true } } },
    },
    categorySplits: {
        where: { isDeleted: false },
        orderBy: { createdAt: 'asc' },
        select: { categoryId: true, amount: true },
    },
};
exports.PUBLIC_EXPENSE_DETAIL_SELECT = {
    ...exports.PUBLIC_EXPENSE_SELECT,
    items: {
        where: { isDeleted: false },
        orderBy: { sortOrder: 'asc' },
        select: {
            id: true,
            description: true,
            quantity: true,
            unitPrice: true,
            totalPrice: true,
            lineDiscount: true,
            categoryId: true,
        },
    },
};
const _assertList = true;
const _assertDetail = true;
void _assertList;
void _assertDetail;
async function listPublicExpenses(prisma, accountId, q) {
    const limit = q.limit ?? public_expense_dto_1.PUBLIC_EXPENSES_DEFAULT_LIMIT;
    const where = { accountId, isDeleted: false, isPlanned: false };
    const and = [];
    const date = (0, list_feed_util_1.dateRangeFilter)(q.date_from, q.date_to);
    if (date)
        where.date = date;
    if (q.category_id)
        where.categoryId = q.category_id;
    if (q.min_amount !== undefined || q.max_amount !== undefined) {
        where.amount = {
            ...(q.min_amount !== undefined ? { gte: q.min_amount } : {}),
            ...(q.max_amount !== undefined ? { lte: q.max_amount } : {}),
        };
    }
    if (q.merchant)
        where.merchant = { contains: q.merchant, mode: 'insensitive' };
    if (q.project_id)
        where.projectExpenses = { some: { projectId: q.project_id, isDeleted: false } };
    if (q.search)
        and.push((0, list_feed_util_1.descriptionSearchWhere)(q.search));
    if (q.cursor !== undefined)
        and.push((0, list_feed_util_1.listCursorWhere)(q.cursor));
    if (and.length > 0)
        where.AND = and;
    const fetched = await prisma.expense.findMany({
        where,
        select: exports.PUBLIC_EXPENSE_SELECT,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        take: limit + 1,
    });
    const { page, hasMore, nextCursor } = (0, list_feed_util_1.listPage)(fetched, limit);
    return { rows: await attachReceiptFlags(prisma, accountId, page), nextCursor, hasMore };
}
async function getPublicExpense(prisma, accountId, id) {
    const row = await prisma.expense.findFirst({
        where: { id, accountId, isDeleted: false, isPlanned: false },
        select: exports.PUBLIC_EXPENSE_DETAIL_SELECT,
    });
    if (!row)
        throw new public_api_error_1.PublicApiError(404, 'not_found', 'Expense not found.');
    const [withFlag] = await attachReceiptFlags(prisma, accountId, [row]);
    return withFlag;
}
const PUBLIC_EXPENSE_CHANGES_SELECT = {
    ...exports.PUBLIC_EXPENSE_DETAIL_SELECT,
    isDeleted: true,
    isPlanned: true,
};
async function listPublicExpenseChanges(prisma, accountId, q) {
    const limit = q.limit ?? public_expense_dto_1.PUBLIC_CHANGES_DEFAULT_LIMIT;
    const after = q.cursor !== undefined ? (0, list_feed_util_1.feedAfterWhere)(q.cursor) : undefined;
    const settledBefore = await (0, list_feed_util_1.feedHorizon)(prisma);
    const where = { accountId, updatedAt: { lte: settledBefore } };
    if (after)
        where.AND = [after];
    const fetched = await prisma.expense.findMany({
        where,
        select: PUBLIC_EXPENSE_CHANGES_SELECT,
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
        take: limit + 1,
    });
    const { page, hasMore, nextCursor } = (0, list_feed_util_1.feedPage)(fetched, limit, q.cursor);
    const live = page.filter((r) => !r.isDeleted && !r.isPlanned);
    const flagged = new Map((await attachReceiptFlags(prisma, accountId, live)).map((r) => [r.id, r]));
    const changes = page.map((r) => {
        const row = flagged.get(r.id);
        if (!row)
            return { type: 'delete', id: r.id, deletedAt: r.updatedAt };
        const { isDeleted: _d, isPlanned: _p, ...detail } = row;
        return { type: 'upsert', row: detail };
    });
    return { changes, nextCursor, hasMore };
}
const RECEIPT_EXTENSIONS = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/heif': 'heif',
    'application/pdf': 'pdf',
};
async function getPublicReceipt(prisma, accountId, id) {
    const row = await prisma.expense.findFirst({
        where: { id, accountId, isDeleted: false, isPlanned: false },
        select: { id: true, receiptImage: true },
    });
    if (!row?.receiptImage)
        throw new public_api_error_1.PublicApiError(404, 'not_found', 'Receipt not found.');
    const bytes = Buffer.from(row.receiptImage);
    const contentType = (0, receipt_content_type_1.sniffReceiptContentType)(bytes) ?? 'application/octet-stream';
    return { id: row.id, bytes, contentType, extension: RECEIPT_EXTENSIONS[contentType] ?? 'bin' };
}
async function attachReceiptFlags(prisma, accountId, rows) {
    if (rows.length === 0)
        return [];
    const withReceipt = await prisma.expense.findMany({
        where: { accountId, id: { in: rows.map((r) => r.id) }, receiptImage: { not: null } },
        select: { id: true },
    });
    const ids = new Set(withReceipt.map((r) => r.id));
    return rows.map((r) => ({ ...r, hasReceipt: ids.has(r.id) }));
}
//# sourceMappingURL=public-expenses.query.js.map