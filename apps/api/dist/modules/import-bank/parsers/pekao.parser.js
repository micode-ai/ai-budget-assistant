"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PekaoParser = void 0;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const merchants_pl_1 = require("../merchants/merchants-pl");
class PekaoParser {
    constructor() {
        this.id = 'pekao';
        this.displayName = 'Pekao SA';
    }
    detect(headers) {
        const lower = headers.map((h) => h.toLowerCase());
        return lower.includes('data operacji') && lower.includes('data waluty') && lower.includes('kwota');
    }
    parse(text, _opts) {
        const result = Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            delimiter: ';',
        });
        const headers = result.meta.fields ?? [];
        const rows = result.data
            .map((r, i) => this.toRow(r, i))
            .filter((r) => r != null);
        return { rows, detectedHeaders: headers };
    }
    toRow(r, idx) {
        const date = (0, polish_date_1.parsePolishDate)(r['Data operacji'] || r['Data waluty'] || '');
        const amount = (0, polish_amount_1.parsePolishAmount)(r['Kwota'] || '');
        if (!date || !Number.isFinite(amount))
            return null;
        const counterparty = (r['Nadawca/Odbiorca'] || '').trim();
        const description = (r['Opis'] || '').trim();
        return {
            idx,
            kind: amount < 0 ? 'expense' : 'income',
            date,
            amount: Math.abs(amount),
            currencyCode: (r['Waluta'] || 'PLN').trim(),
            description: description || counterparty,
            merchant: counterparty || undefined,
            suggestedCategoryName: (0, merchants_pl_1.suggestCategoryFromMerchantPL)(counterparty),
        };
    }
}
exports.PekaoParser = PekaoParser;
//# sourceMappingURL=pekao.parser.js.map