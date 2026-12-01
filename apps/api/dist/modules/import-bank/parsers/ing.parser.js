"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IngParser = void 0;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const merchants_pl_1 = require("../merchants/merchants-pl");
class IngParser {
    constructor() {
        this.id = 'ing';
        this.displayName = 'ING Bank Śląski';
    }
    detect(headers) {
        const lower = headers.map((h) => h.toLowerCase());
        return lower.includes('dane kontrahenta') && lower.some((h) => h.includes('kwota transakcji'));
    }
    parse(text, _opts) {
        const result = Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            delimiter: ';',
        });
        const headers = result.meta.fields ?? [];
        const amountCol = headers.find((h) => h.toLowerCase().includes('kwota transakcji')) ?? '';
        const rows = result.data
            .map((r, i) => this.toRow(r, i, amountCol))
            .filter((r) => r != null);
        return { rows, detectedHeaders: headers };
    }
    toRow(r, idx, amountCol) {
        const date = (0, polish_date_1.parsePolishDate)(r['Data transakcji'] || r['Data księgowania'] || '');
        const amount = (0, polish_amount_1.parsePolishAmount)(r[amountCol] || '');
        if (!date || !Number.isFinite(amount))
            return null;
        const counterparty = (r['Dane kontrahenta'] || '').trim();
        const tytul = (r['Tytuł'] || '').trim();
        const currencyCode = (r['Waluta'] || 'PLN').trim();
        const kind = amount < 0 ? 'expense' : 'income';
        const description = tytul || counterparty;
        const merchant = counterparty || undefined;
        return {
            idx,
            kind,
            date,
            amount: Math.abs(amount),
            currencyCode,
            description,
            merchant,
            suggestedCategoryName: (0, merchants_pl_1.suggestCategoryFromMerchantPL)(merchant),
        };
    }
}
exports.IngParser = IngParser;
//# sourceMappingURL=ing.parser.js.map