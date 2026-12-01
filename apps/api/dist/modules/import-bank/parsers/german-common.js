"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notNull = void 0;
exports.parseGermanDate = parseGermanDate;
exports.parseGermanAmount = parseGermanAmount;
exports.findHeaderLine = findHeaderLine;
exports.parseTable = parseTable;
exports.detectCells = detectCells;
exports.clean = clean;
exports.germanRow = germanRow;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const merchants_de_1 = require("../merchants/merchants-de");
function parseGermanDate(raw) {
    const s = (raw ?? '').trim().replace(/^"|"$/g, '');
    const short = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2})$/);
    if (short)
        return (0, polish_date_1.parsePolishDate)(`${short[1]}.${short[2]}.20${short[3]}`);
    return (0, polish_date_1.parsePolishDate)(s);
}
function parseGermanAmount(raw) {
    let s = (raw ?? '').replace(/€/g, '').trim().replace(/^\+/, '');
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s))
        s = s.replace(/\./g, '');
    return (0, polish_amount_1.parsePolishAmount)(s);
}
function findHeaderLine(lines, needles) {
    return lines.findIndex((l) => {
        const low = l.toLowerCase();
        return needles.every((n) => low.includes(n));
    });
}
function parseTable(text, needles, delimiter = ';') {
    const lines = text.split(/\r?\n/);
    const idx = findHeaderLine(lines, needles);
    const csv = idx >= 0 ? lines.slice(idx).join('\n') : text;
    const result = Papa.parse(csv, {
        header: true,
        skipEmptyLines: true,
        delimiter,
        transformHeader: (h) => h.trim(),
    });
    return { rows: result.data, headers: result.meta.fields ?? [] };
}
function detectCells(headers, sampleRows = []) {
    return [...headers, ...sampleRows.flat()].map((c) => (c ?? '').trim().toLowerCase());
}
function clean(s) {
    return (s ?? '').replace(/\s+/g, ' ').trim();
}
function germanRow(idx, f) {
    if (!f.date || !Number.isFinite(f.amount) || f.amount === 0)
        return null;
    const counterparty = clean(f.counterparty);
    const purpose = clean(f.purpose);
    const currency = clean(f.currency).toUpperCase();
    return {
        idx,
        kind: (f.amount < 0 ? 'expense' : 'income'),
        date: f.date,
        amount: Math.abs(f.amount),
        currencyCode: /^[A-Z]{3}$/.test(currency) ? currency : 'EUR',
        description: purpose || counterparty,
        merchant: counterparty || undefined,
        suggestedCategoryName: (0, merchants_de_1.suggestCategoryFromMerchantDE)(`${counterparty} ${purpose}`),
    };
}
const notNull = (r) => r != null;
exports.notNull = notNull;
//# sourceMappingURL=german-common.js.map