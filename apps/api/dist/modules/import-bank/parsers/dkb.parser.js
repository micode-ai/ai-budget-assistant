"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DkbParser = void 0;
const german_common_1 = require("./german-common");
class DkbParser {
    constructor() {
        this.id = 'dkb';
        this.displayName = 'DKB';
    }
    detect(headers, sampleRows = []) {
        const cells = (0, german_common_1.detectCells)(headers, sampleRows);
        if (cells.includes('zahlungsempfänger*in') && cells.includes('umsatztyp'))
            return true;
        if (cells.includes('auftraggeber / begünstigter') && cells.includes('betrag (eur)'))
            return true;
        const first = (headers[0] ?? '').trim().toLowerCase();
        const second = (headers[1] ?? '').trim().toLowerCase();
        if (/^(girokonto|tagesgeld|dkb festgeld)/.test(first) && /^de\d{2}/.test(second))
            return true;
        return first === 'kontonummer:' && /^de\d{2}/.test(second) && cells.includes('von:');
    }
    parse(text, _opts) {
        const modern = (0, german_common_1.parseTable)(text, ['buchungsdatum', 'umsatztyp']);
        if (modern.headers.includes('Umsatztyp')) {
            const parsed = modern.rows
                .map((r, i) => {
                if ((r['Status'] ?? '').toLowerCase().startsWith('vorgemerkt'))
                    return null;
                const incoming = (r['Umsatztyp'] ?? '').toLowerCase() === 'eingang';
                const party = incoming ? r['Zahlungspflichtige*r'] : r['Zahlungsempfänger*in'];
                return (0, german_common_1.germanRow)(i, {
                    date: (0, german_common_1.parseGermanDate)(r['Buchungsdatum']),
                    amount: (0, german_common_1.parseGermanAmount)(r['Betrag (€)'] ?? r['Betrag (EUR)']),
                    counterparty: (party ?? '').split('//')[0],
                    purpose: r['Verwendungszweck'],
                });
            })
                .filter(german_common_1.notNull);
            return { rows: parsed, detectedHeaders: modern.headers };
        }
        const legacy = (0, german_common_1.parseTable)(text, ['buchungstag', 'auftraggeber / begünstigter']);
        const parsed = legacy.rows
            .map((r, i) => (0, german_common_1.germanRow)(i, {
            date: (0, german_common_1.parseGermanDate)(r['Buchungstag']),
            amount: (0, german_common_1.parseGermanAmount)(r['Betrag (EUR)']),
            counterparty: r['Auftraggeber / Begünstigter'],
            purpose: r['Verwendungszweck'] || r['Buchungstext'],
        }))
            .filter(german_common_1.notNull);
        return { rows: parsed, detectedHeaders: legacy.headers };
    }
}
exports.DkbParser = DkbParser;
//# sourceMappingURL=dkb.parser.js.map