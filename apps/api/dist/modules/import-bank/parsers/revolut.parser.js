"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RevolutParser = void 0;
const Papa = require("papaparse");
const merchants_pl_1 = require("../merchants/merchants-pl");
class RevolutParser {
    constructor() {
        this.id = 'revolut';
        this.displayName = 'Revolut';
    }
    detect(headers) {
        const lower = new Set(headers.map((h) => h.toLowerCase().trim()));
        return (lower.has('started date') &&
            lower.has('completed date') &&
            lower.has('balance'));
    }
    parse(text, _opts) {
        const result = Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            delimiter: ',',
        });
        const headers = result.meta.fields ?? [];
        const rows = result.data
            .map((r, i) => this.toRow(r, i))
            .filter((r) => r != null);
        return { rows, detectedHeaders: headers };
    }
    toRow(r, idx) {
        const state = (r['State'] ?? '').trim().toUpperCase();
        if (state !== 'COMPLETED')
            return null;
        const dateRaw = (r['Started Date'] ?? '').trim();
        const date = this.parseDate(dateRaw);
        if (!date)
            return null;
        const amountRaw = (r['Amount'] ?? '').trim();
        const amount = parseFloat(amountRaw);
        if (!Number.isFinite(amount))
            return null;
        const currencyCode = (r['Currency'] ?? 'PLN').trim().toUpperCase();
        const description = (r['Description'] ?? '').trim();
        const merchant = description || undefined;
        const kind = amount < 0 ? 'expense' : 'income';
        return {
            idx,
            kind,
            date,
            amount: Math.abs(amount),
            currencyCode,
            description,
            merchant,
            suggestedCategoryName: (0, merchants_pl_1.suggestCategoryFromMerchantPL)(description),
        };
    }
    parseDate(raw) {
        const m = raw.match(/^(\d{4}-\d{2}-\d{2})/);
        return m ? m[1] : null;
    }
}
exports.RevolutParser = RevolutParser;
//# sourceMappingURL=revolut.parser.js.map