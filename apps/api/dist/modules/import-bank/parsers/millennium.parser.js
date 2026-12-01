"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MillenniumParser = void 0;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const merchants_pl_1 = require("../merchants/merchants-pl");
class MillenniumParser {
    constructor() {
        this.id = 'millennium';
        this.displayName = 'Bank Millennium';
    }
    detect(headers) {
        const lower = headers.map((h) => h.toLowerCase());
        return lower.includes('obciążenie') && lower.includes('uznanie');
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
        const date = (0, polish_date_1.parsePolishDate)(r['Data transakcji'] || '');
        if (!date)
            return null;
        const debit = (0, polish_amount_1.parsePolishAmount)(r['Obciążenie'] || '');
        const credit = (0, polish_amount_1.parsePolishAmount)(r['Uznanie'] || '');
        let amount;
        let kind;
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
        const description = (r['Opis'] || '').trim();
        return {
            idx,
            kind,
            date,
            amount,
            currencyCode: (r['Waluta'] || 'PLN').trim(),
            description,
            merchant: undefined,
            suggestedCategoryName: (0, merchants_pl_1.suggestCategoryFromMerchantPL)(description),
        };
    }
}
exports.MillenniumParser = MillenniumParser;
//# sourceMappingURL=millennium.parser.js.map