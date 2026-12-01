"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.N26Parser = void 0;
const Papa = require("papaparse");
const german_common_1 = require("./german-common");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
class N26Parser {
    constructor() {
        this.id = 'n26';
        this.displayName = 'N26';
    }
    detect(headers, sampleRows = []) {
        const cells = (0, german_common_1.detectCells)(headers, sampleRows);
        if (cells.includes('partner iban') && cells.includes('account name'))
            return true;
        if (cells.includes('transaction type') && cells.includes('amount (foreign currency)'))
            return true;
        return cells.includes('transaktionstyp') && cells.includes('betrag (fremdwährung)');
    }
    parse(text, opts) {
        const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
        const delimiter = opts?.delimiter ?? (firstLine.split(';').length > firstLine.split(',').length ? ';' : ',');
        const result = Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            delimiter,
            transformHeader: (h) => h.trim(),
        });
        const headers = result.meta.fields ?? [];
        const pick = (r, ...keys) => keys.map((k) => r[k]).find((v) => v != null && v !== '') ?? '';
        const rows = result.data
            .map((r, i) => {
            const purpose = pick(r, 'Payment Reference', 'Payment reference', 'Verwendungszweck');
            return (0, german_common_1.germanRow)(i, {
                date: (0, polish_date_1.parsePolishDate)(pick(r, 'Booking Date', 'Date', 'Datum')),
                amount: (0, polish_amount_1.parsePolishAmount)(pick(r, 'Amount (EUR)', 'Betrag (EUR)'), 'standard'),
                currency: 'EUR',
                counterparty: pick(r, 'Partner Name', 'Payee', 'Empfänger'),
                purpose: purpose === '-' ? '' : purpose,
            });
        })
            .filter(german_common_1.notNull);
        return { rows, detectedHeaders: headers };
    }
}
exports.N26Parser = N26Parser;
//# sourceMappingURL=n26.parser.js.map