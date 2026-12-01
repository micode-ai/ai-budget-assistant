"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UniversalParser = void 0;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
class UniversalParser {
    constructor() {
        this.id = 'universal';
        this.displayName = 'Other (custom mapping)';
    }
    detect(_headers, _sampleRows) {
        return false;
    }
    parse(text, opts) {
        const mapping = opts?.columnMapping;
        if (!mapping) {
            throw new Error('UniversalParser requires opts.columnMapping');
        }
        const delimiter = opts?.delimiter ?? ';';
        const amountFormat = opts?.amountFormat ?? 'polish';
        const dateFormat = opts?.dateFormat ?? 'auto';
        const defaultCurrency = opts?.defaultCurrency ?? 'PLN';
        const result = Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            delimiter,
        });
        const headers = result.meta.fields ?? [];
        const rows = result.data
            .map((r, i) => this.toRow(r, i, mapping, amountFormat, dateFormat, defaultCurrency))
            .filter((r) => r != null);
        return { rows, detectedHeaders: headers };
    }
    toRow(r, idx, mapping, amountFormat, dateFormat, defaultCurrency) {
        const date = (0, polish_date_1.parsePolishDate)(r[mapping.date] || '', dateFormat);
        if (!date)
            return null;
        let amount;
        let kind;
        if (typeof mapping.amount === 'string') {
            const raw = (0, polish_amount_1.parsePolishAmount)(r[mapping.amount] || '', amountFormat);
            if (!Number.isFinite(raw))
                return null;
            amount = Math.abs(raw);
            kind = raw < 0 ? 'expense' : 'income';
        }
        else {
            const debit = (0, polish_amount_1.parsePolishAmount)(r[mapping.amount.debit] || '', amountFormat);
            const credit = (0, polish_amount_1.parsePolishAmount)(r[mapping.amount.credit] || '', amountFormat);
            if (Number.isFinite(debit) && debit > 0) {
                amount = debit;
                kind = 'expense';
            }
            else if (Number.isFinite(credit) && credit > 0) {
                amount = credit;
                kind = 'income';
            }
            else {
                return null;
            }
        }
        const description = (r[mapping.description] || '').trim();
        const counterparty = mapping.counterparty ? (r[mapping.counterparty] || '').trim() : undefined;
        const currencyCode = mapping.currency ? (r[mapping.currency] || defaultCurrency).trim() : defaultCurrency;
        return {
            idx,
            kind,
            date,
            amount,
            currencyCode,
            description: description || counterparty || '',
            merchant: counterparty,
            suggestedCategoryName: undefined,
        };
    }
}
exports.UniversalParser = UniversalParser;
//# sourceMappingURL=universal.parser.js.map