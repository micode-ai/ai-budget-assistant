"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PkoParser = void 0;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const merchants_pl_1 = require("../merchants/merchants-pl");
class PkoParser {
    constructor() {
        this.id = 'pko';
        this.displayName = 'PKO BP';
    }
    detect(headers, sampleRows = []) {
        const joined = [...headers, ...sampleRows.flat()].join(' ').toLowerCase();
        return (joined.includes('data operacji') &&
            joined.includes('kwota') &&
            joined.includes('typ transakcji'));
    }
    parse(text, _opts) {
        const result = Papa.parse(text, { skipEmptyLines: true, delimiter: ',' });
        const data = result.data;
        if (data.length === 0)
            return { rows: [], detectedHeaders: [] };
        const header = data[0].map((h) => h.trim());
        const col = (name) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase());
        const idx = {
            date: col('Data operacji'),
            amount: col('Kwota'),
            currency: col('Waluta'),
            type: col('Typ transakcji'),
            opis: col('Opis transakcji'),
        };
        const rows = data
            .slice(1)
            .map((cells, i) => this.toRow(cells, i, idx))
            .filter((r) => r != null);
        return { rows, detectedHeaders: header };
    }
    toRow(cells, i, idx) {
        const date = (0, polish_date_1.parsePolishDate)(idx.date >= 0 ? cells[idx.date] ?? '' : '');
        const amount = (0, polish_amount_1.parsePolishAmount)(idx.amount >= 0 ? cells[idx.amount] ?? '' : '');
        if (!date || !Number.isFinite(amount))
            return null;
        const currencyCode = (idx.currency >= 0 ? (cells[idx.currency] ?? '').trim() : '') || 'PLN';
        const typ = idx.type >= 0 ? (cells[idx.type] ?? '').trim() : '';
        const description = this.buildDescription(cells, idx) || typ;
        return {
            idx: i,
            kind: amount < 0 ? 'expense' : 'income',
            date,
            amount: Math.abs(amount),
            currencyCode,
            description,
            merchant: description || undefined,
            suggestedCategoryName: (0, merchants_pl_1.suggestCategoryFromMerchantPL)(description),
        };
    }
    buildDescription(cells, idx) {
        const tail = cells.join(' | ');
        const adres = tail.match(/Adres:\s*([^|]+?)(?:\s+Miasto:|\s*\||$)/i);
        if (adres && adres[1].trim())
            return adres[1].trim();
        const odbiorca = tail.match(/Nazwa odbiorcy:\s*([^|]+?)(?:\s*\||$)/i);
        if (odbiorca && odbiorca[1].trim())
            return odbiorca[1].trim();
        const nadawca = tail.match(/Nazwa nadawcy:\s*([^|]+?)(?:\s*\||$)/i);
        if (nadawca && nadawca[1].trim())
            return nadawca[1].trim();
        const opisRaw = idx.opis >= 0 ? cells[idx.opis] ?? '' : '';
        const tytul = opisRaw.replace(/^Tytuł:\s*/i, '').trim();
        if (tytul && !/^[\d\s]+$/.test(tytul))
            return tytul;
        return '';
    }
}
exports.PkoParser = PkoParser;
//# sourceMappingURL=pko.parser.js.map