"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VolksbankParser = void 0;
const german_common_1 = require("./german-common");
class VolksbankParser {
    constructor() {
        this.id = 'volksbank';
        this.displayName = 'Volksbank / Raiffeisenbank';
    }
    detect(headers, sampleRows = []) {
        const cells = (0, german_common_1.detectCells)(headers, sampleRows);
        return cells.includes('name zahlungsbeteiligter') && cells.includes('iban auftragskonto');
    }
    parse(text, _opts) {
        const { rows, headers } = (0, german_common_1.parseTable)(text, ['name zahlungsbeteiligter', 'betrag']);
        const parsed = rows
            .map((r, i) => (0, german_common_1.germanRow)(i, {
            date: (0, german_common_1.parseGermanDate)(r['Buchungstag']),
            amount: (0, german_common_1.parseGermanAmount)(r['Betrag']),
            currency: r['Waehrung'] ?? r['Währung'],
            counterparty: r['Name Zahlungsbeteiligter'],
            purpose: (r['Verwendungszweck'] || r['Buchungstext'] || '').split(/\s(?:EREF|MREF|CRED|IBAN|BIC):/)[0],
        }))
            .filter(german_common_1.notNull);
        return { rows: parsed, detectedHeaders: headers };
    }
}
exports.VolksbankParser = VolksbankParser;
//# sourceMappingURL=volksbank.parser.js.map