"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonefyParser = void 0;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const delimiter_1 = require("../utils/delimiter");
const MONEFY_BOOKKEEPING_CATEGORY = /^(To|From|Initial balance) '.*'$/;
class MonefyParser {
    constructor() {
        this.id = 'monefy';
        this.displayName = 'Monefy';
    }
    detect(headers, _sampleRows = []) {
        const lower = headers.map((h) => h.toLowerCase().trim());
        const has = (name) => lower.includes(name);
        const currencyCount = lower.filter((h) => h === 'currency').length;
        return (currencyCount >= 2 &&
            has('date') &&
            has('account') &&
            has('category') &&
            has('amount') &&
            has('description'));
    }
    parse(text, opts) {
        const delimiter = opts?.delimiter ?? (0, delimiter_1.sniffDelimiter)(text);
        const result = Papa.parse(text, {
            header: false,
            skipEmptyLines: true,
            delimiter,
        });
        const [headerRow, ...dataRows] = result.data;
        if (!headerRow)
            return { rows: [], detectedHeaders: [] };
        const detectedHeaders = headerRow.map((h) => String(h).trim());
        const col = this.columnIndexes(detectedHeaders);
        const dateFormat = (0, polish_date_1.inferSlashDateOrder)(dataRows.map((cells) => (col.date >= 0 ? String(cells[col.date] ?? '') : '')));
        const rows = dataRows
            .map((cells, i) => this.toRow(cells, i, col, dateFormat))
            .filter((r) => r != null);
        return { rows, detectedHeaders };
    }
    columnIndexes(headers) {
        const lower = headers.map((h) => h.toLowerCase().trim());
        return {
            date: lower.indexOf('date'),
            category: lower.indexOf('category'),
            amount: lower.indexOf('amount'),
            currency: lower.indexOf('currency'),
            description: lower.indexOf('description'),
        };
    }
    toRow(cells, idx, col, dateFormat) {
        const at = (index) => (index >= 0 ? (cells[index] ?? '').trim() : '');
        const date = (0, polish_date_1.parsePolishDate)(at(col.date), dateFormat);
        if (!date)
            return null;
        const amount = (0, polish_amount_1.parsePolishAmount)(at(col.amount), 'polish');
        if (!Number.isFinite(amount) || amount === 0)
            return null;
        const category = at(col.category);
        if (MONEFY_BOOKKEEPING_CATEGORY.test(category))
            return null;
        const note = at(col.description);
        const description = note || category;
        if (!description)
            return null;
        return {
            idx,
            kind: (amount < 0 ? 'expense' : 'income'),
            date,
            amount: Math.abs(amount),
            currencyCode: (at(col.currency) || 'PLN').toUpperCase(),
            description,
            merchant: note || undefined,
            suggestedCategoryName: category || undefined,
        };
    }
}
exports.MonefyParser = MonefyParser;
//# sourceMappingURL=monefy.parser.js.map