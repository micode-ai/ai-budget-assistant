"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommerzbankParser = void 0;
const german_common_1 = require("./german-common");
class CommerzbankParser {
    constructor() {
        this.id = 'commerzbank';
        this.displayName = 'Commerzbank';
    }
    detect(headers, sampleRows = []) {
        const cells = (0, german_common_1.detectCells)(headers, sampleRows);
        return cells.includes('umsatzart') && cells.includes('iban kontoinhaber');
    }
    parse(text, _opts) {
        const { rows, headers } = (0, german_common_1.parseTable)(text, ['buchungstag', 'umsatzart']);
        const parsed = rows
            .map((r, i) => {
            const amount = (0, german_common_1.parseGermanAmount)(r['Betrag']);
            const party = amount < 0 ? r['Empfänger'] : r['Sender'];
            const purpose = r['Verwendungszweck'] ||
                (r['Buchungstext'] ?? '').split(/\s(?:End-to-End-Ref\.|Mandatsref|Gläubiger-ID|SEPA-)/)[0];
            return (0, german_common_1.germanRow)(i, {
                date: (0, german_common_1.parseGermanDate)(r['Buchungstag']),
                amount,
                currency: r['Währung'],
                counterparty: party,
                purpose,
            });
        })
            .filter(german_common_1.notNull);
        return { rows: parsed, detectedHeaders: headers };
    }
}
exports.CommerzbankParser = CommerzbankParser;
//# sourceMappingURL=commerzbank.parser.js.map