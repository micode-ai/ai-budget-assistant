"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_PAGINATE_BATCH_SIZE = void 0;
exports.paginateById = paginateById;
exports.DEFAULT_PAGINATE_BATCH_SIZE = 500;
async function* paginateById(fetchPage, batchSize = exports.DEFAULT_PAGINATE_BATCH_SIZE) {
    let cursor;
    for (;;) {
        const page = await fetchPage(cursor);
        if (page.length === 0)
            return;
        yield page;
        if (page.length < batchSize)
            return;
        cursor = page[page.length - 1].id;
    }
}
//# sourceMappingURL=paginate.js.map