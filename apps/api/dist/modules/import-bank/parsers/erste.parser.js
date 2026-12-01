"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ErsteParser = void 0;
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const merchants_pl_1 = require("../merchants/merchants-pl");
const THOUSANDS_SEP = ' ' + String.fromCharCode(0x00a0);
const NUM = `[0-9]{1,3}(?:[${THOUSANDS_SEP}][0-9]{3})*,[0-9]{2}`;
const AMOUNTS_LINE = new RegExp(`^(${NUM})\\s+(${NUM})\\s+(${NUM})$`);
const START_LINE = /^([0-9]{1,2}\.[0-9]{1,2}\.[0-9]{4})\s+([0-9]{1,2}\.[0-9]{1,2}\.[0-9]{4})\s+(.*)$/;
class ErsteParser {
    constructor() {
        this.id = 'erste';
        this.displayName = 'Erste Bank';
        this.format = 'pdf';
    }
    detect(headers, sampleRows = []) {
        const joined = [...headers, ...sampleRows.flat()].join(' ').toLowerCase();
        return (joined.includes('erste bank polska') ||
            (joined.includes('wyciąg') && joined.includes('wpływy') && joined.includes('wydatki')));
    }
    parse(text, _opts) {
        const lines = text.split(/\r?\n/).map((l) => l.trim());
        let started = false;
        let current = null;
        const finished = [];
        for (const line of lines) {
            if (!line)
                continue;
            if (line.includes('Saldo początkowe')) {
                started = true;
                continue;
            }
            if (line.includes('Saldo końcowe'))
                break;
            if (!started)
                continue;
            const startM = line.match(START_LINE);
            if (startM) {
                current = { bookingDate: startM[1], opDate: startM[2], opis: [startM[3]] };
                continue;
            }
            const amtM = line.match(AMOUNTS_LINE);
            if (amtM && current) {
                finished.push({
                    ...current,
                    wplywy: (0, polish_amount_1.parsePolishAmount)(amtM[1]),
                    wydatki: (0, polish_amount_1.parsePolishAmount)(amtM[2]),
                });
                current = null;
                continue;
            }
            if (current)
                current.opis.push(line);
        }
        const rows = finished
            .map((b, i) => this.toRow(b, i))
            .filter((r) => r != null);
        return { rows, detectedHeaders: ['data operacji', 'opis', 'wpływy', 'wydatki', 'saldo'] };
    }
    toRow(b, i) {
        const date = (0, polish_date_1.parsePolishDate)(b.opDate || b.bookingDate);
        if (!date)
            return null;
        const inflow = Number.isFinite(b.wplywy) ? b.wplywy : 0;
        const outflow = Number.isFinite(b.wydatki) ? b.wydatki : 0;
        let kind;
        let amount;
        if (inflow > 0) {
            kind = 'income';
            amount = inflow;
        }
        else if (outflow > 0) {
            kind = 'expense';
            amount = outflow;
        }
        else {
            return null;
        }
        const opisFull = b.opis.join(' ').replace(/\s+/g, ' ').trim();
        const cardM = opisFull.match(/KART[ĄA]\s+[\d.,]+\s*PLN\s+(.+)$/i);
        const description = cardM ? cardM[1].trim() : opisFull;
        return {
            idx: i,
            kind,
            date,
            amount,
            currencyCode: 'PLN',
            description,
            merchant: description || undefined,
            suggestedCategoryName: (0, merchants_pl_1.suggestCategoryFromMerchantPL)(opisFull),
        };
    }
}
exports.ErsteParser = ErsteParser;
//# sourceMappingURL=erste.parser.js.map