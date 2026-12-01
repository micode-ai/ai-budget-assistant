"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MBankParser = void 0;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const merchants_pl_1 = require("../merchants/merchants-pl");
class MBankParser {
    constructor() {
        this.id = 'mbank';
        this.displayName = 'mBank';
    }
    detect(headers, sampleRows = []) {
        const cells = [...headers, ...sampleRows.flat()].map((x) => (x ?? '').toLowerCase());
        if (cells.some((c) => c.includes('mbank s.a.')))
            return true;
        return (cells.some((c) => c.startsWith('#data operacji')) &&
            cells.some((c) => c.startsWith('#kwota')));
    }
    parse(text, _opts) {
        const lines = text.split(/\r?\n/);
        const currencyCode = this.extractCurrency(lines);
        const headerIdx = lines.findIndex((l) => {
            const low = l.toLowerCase();
            return low.includes('#data operacji') && low.includes('#kwota');
        });
        const csvText = headerIdx >= 0 ? lines.slice(headerIdx).join('\n') : text;
        const result = Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
            delimiter: ';',
        });
        const headers = result.meta.fields ?? [];
        const rows = result.data
            .map((r, i) => this.toRow(r, i, currencyCode))
            .filter((r) => r != null);
        return { rows, detectedHeaders: headers };
    }
    extractCurrency(lines) {
        const idx = lines.findIndex((l) => l.toLowerCase().startsWith('#waluta'));
        if (idx >= 0 && lines[idx + 1]) {
            const cur = lines[idx + 1].split(';')[0].trim().toUpperCase();
            if (/^[A-Z]{3}$/.test(cur))
                return cur;
        }
        return 'PLN';
    }
    toRow(r, idx, currencyCode) {
        const dateRaw = r['#Data operacji'] || r['#Data księgowania'] || '';
        const amountRaw = r['#Kwota'] || '';
        const opis = (r['#Opis operacji'] || '').trim();
        const tytul = (r['#Tytuł'] || '').trim();
        const counterparty = (r['#Nadawca/Odbiorca'] || '').trim();
        const date = (0, polish_date_1.parsePolishDate)(dateRaw);
        const amount = (0, polish_amount_1.parsePolishAmount)(amountRaw);
        if (!date || !Number.isFinite(amount))
            return null;
        const currencyMatch = amountRaw.trim().match(/([A-Z]{3})$/u);
        const currency = currencyMatch?.[1] ?? currencyCode;
        const kind = amount < 0 ? 'expense' : 'income';
        const description = tytul || opis || counterparty;
        const merchant = tytul || counterparty || opis || undefined;
        const categorySource = [tytul, counterparty, opis].filter(Boolean).join(' ');
        return {
            idx,
            kind,
            date,
            amount: Math.abs(amount),
            currencyCode: currency,
            description,
            merchant,
            suggestedCategoryName: (0, merchants_pl_1.suggestCategoryFromMerchantPL)(categorySource),
        };
    }
}
exports.MBankParser = MBankParser;
//# sourceMappingURL=mbank.parser.js.map