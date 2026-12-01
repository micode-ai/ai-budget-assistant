"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AliorParser = void 0;
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const merchants_pl_1 = require("../merchants/merchants-pl");
const THOUSANDS_SEP = ' ' + String.fromCharCode(0x00a0);
const NUM = `[0-9]{1,3}(?:[${THOUSANDS_SEP}][0-9]{3})*,[0-9]{2}`;
const DATE_LINE = /^[0-9]{4}\.[0-9]{2}\.[0-9]{2}$/;
const AMOUNT_LINE = new RegExp(`^(.+?)\\s+(-?${NUM})\\s+(${NUM})$`);
class AliorParser {
    constructor() {
        this.id = 'alior';
        this.displayName = 'Alior Bank';
        this.format = 'pdf';
    }
    detect(headers, sampleRows = []) {
        const joined = [...headers, ...sampleRows.flat()].join(' ').toLowerCase();
        return joined.includes('alior bank');
    }
    parse(text, _opts) {
        const lines = text.split(/\r?\n/).map((l) => l.trim());
        const out = [];
        for (let i = 0; i + 2 < lines.length; i++) {
            if (!DATE_LINE.test(lines[i]) || !DATE_LINE.test(lines[i + 1]))
                continue;
            const amtM = lines[i + 2].match(AMOUNT_LINE);
            if (!amtM)
                continue;
            const kwota = (0, polish_amount_1.parsePolishAmount)(amtM[2]);
            if (!Number.isFinite(kwota) || kwota === 0)
                continue;
            const opDate = (0, polish_date_1.parsePolishDate)(lines[i + 1].replace(/\./g, '-'));
            if (!opDate)
                continue;
            const opis = amtM[1].trim();
            const merchant = this.extractMerchant(lines[i + 3] ?? '');
            const description = merchant ? `${opis} ${merchant}`.trim() : opis;
            out.push({
                idx: out.length,
                kind: kwota < 0 ? 'expense' : 'income',
                date: opDate,
                amount: Math.abs(kwota),
                currencyCode: 'PLN',
                description,
                merchant: merchant || undefined,
                suggestedCategoryName: (0, merchants_pl_1.suggestCategoryFromMerchantPL)(`${opis} ${merchant}`),
            });
            i += 2;
        }
        return { rows: out, detectedHeaders: ['data operacji', 'opis', 'kwota', 'saldo'] };
    }
    extractMerchant(line) {
        if (!line)
            return '';
        let s = line;
        s = s.replace(/^[A-Z]{0,2}\s*[0-9][0-9 ]{10,}\s*/, '');
        s = s.split(/\s+(?:Data transakcji|Kod MCC|Kwota w walucie|Kwota i waluta|Nowa Bankowość)/i)[0];
        s = s.replace(/\b[0-9]{4}\s+X{4}\s+X{4}\s+[0-9]{4}\b/gi, '');
        return s.replace(/\s+/g, ' ').trim();
    }
}
exports.AliorParser = AliorParser;
//# sourceMappingURL=alior.parser.js.map