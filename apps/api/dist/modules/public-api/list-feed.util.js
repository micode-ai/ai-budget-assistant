"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PUBLIC_CHANGES_SAFETY_LAG_MS = exports.START_CURSOR_PARTS = exports.FEED_CURSOR_ID = exports.ISO_MS = exports.CURSOR_ID = exports.utcDay = void 0;
exports.dateRangeFilter = dateRangeFilter;
exports.descriptionSearchWhere = descriptionSearchWhere;
exports.listCursorWhere = listCursorWhere;
exports.listPage = listPage;
exports.feedAfterWhere = feedAfterWhere;
exports.feedHorizon = feedHorizon;
exports.feedPage = feedPage;
const cursor_util_1 = require("./cursor.util");
const public_expense_dto_1 = require("./dto/public-expense.dto");
const utcDay = (d) => new Date(`${d}T00:00:00.000Z`);
exports.utcDay = utcDay;
exports.CURSOR_ID = /^[0-9A-Za-z-]{1,64}$/;
function dateRangeFilter(from, to) {
    if (!from && !to)
        return undefined;
    const date = {};
    if (from)
        date.gte = (0, exports.utcDay)(from);
    if (to)
        date.lte = (0, exports.utcDay)(to);
    return date;
}
function descriptionSearchWhere(search) {
    return {
        OR: [
            { description: { contains: search, mode: 'insensitive' } },
            { notes: { contains: search, mode: 'insensitive' } },
        ],
    };
}
function listCursorWhere(cursor) {
    const [cDate, cId] = (0, cursor_util_1.decodeCursor)(cursor, 2);
    if (!(0, public_expense_dto_1.isDateOnly)(cDate) || !exports.CURSOR_ID.test(cId))
        throw (0, cursor_util_1.invalidCursor)();
    const d = (0, exports.utcDay)(cDate);
    return { OR: [{ date: { lt: d } }, { date: d, id: { lt: cId } }] };
}
function listPage(fetched, limit) {
    const hasMore = fetched.length > limit;
    const page = hasMore ? fetched.slice(0, limit) : fetched;
    const last = page[page.length - 1];
    const nextCursor = hasMore && last ? (0, cursor_util_1.encodeCursor)([last.date.toISOString().slice(0, 10), last.id]) : null;
    return { page, hasMore, nextCursor };
}
exports.ISO_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
exports.FEED_CURSOR_ID = /^[0-9A-Za-z-]{0,64}$/;
exports.START_CURSOR_PARTS = [new Date(0).toISOString(), ''];
exports.PUBLIC_CHANGES_SAFETY_LAG_MS = 10_000;
function feedAfterWhere(cursor) {
    const [cAt, cId] = (0, cursor_util_1.decodeCursor)(cursor, 2);
    if (!exports.ISO_MS.test(cAt) || !exports.FEED_CURSOR_ID.test(cId))
        throw (0, cursor_util_1.invalidCursor)();
    const at = new Date(cAt);
    if (Number.isNaN(at.getTime()) || at.toISOString() !== cAt)
        throw (0, cursor_util_1.invalidCursor)();
    return { OR: [{ updatedAt: { gt: at } }, { updatedAt: at, id: { gt: cId } }] };
}
async function feedHorizon(prisma) {
    const [{ now: dbNow }] = await prisma.$queryRaw `SELECT now() AS now`;
    return new Date(dbNow.getTime() - exports.PUBLIC_CHANGES_SAFETY_LAG_MS);
}
function feedPage(fetched, limit, inputCursor) {
    const hasMore = fetched.length > limit;
    const page = hasMore ? fetched.slice(0, limit) : fetched;
    const last = page[page.length - 1];
    const nextCursor = last
        ? (0, cursor_util_1.encodeCursor)([last.updatedAt.toISOString(), last.id])
        : (inputCursor ?? (0, cursor_util_1.encodeCursor)(exports.START_CURSOR_PARTS));
    return { page, hasMore, nextCursor };
}
//# sourceMappingURL=list-feed.util.js.map