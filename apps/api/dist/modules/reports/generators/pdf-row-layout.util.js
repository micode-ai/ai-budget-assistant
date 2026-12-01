"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.planTransactionRows = planTransactionRows;
function planTransactionRows(rows, measure, opts) {
    const planned = [];
    let y = opts.startY;
    let page = 0;
    for (const row of rows) {
        const measured = measure(row);
        const height = Math.max(opts.minHeight, Number.isFinite(measured) ? measured : 0);
        if (y + height > opts.pageBottom && y !== opts.pageTopY) {
            page += 1;
            y = opts.pageTopY;
        }
        planned.push({ row, y, page, height });
        y += height;
    }
    return planned;
}
//# sourceMappingURL=pdf-row-layout.util.js.map