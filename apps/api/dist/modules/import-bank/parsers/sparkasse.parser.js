"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SparkasseParser = void 0;
const german_common_1 = require("./german-common");
class SparkasseParser {
    constructor() {
        this.id = 'sparkasse';
        this.displayName = 'Sparkasse';
    }
    detect(headers, sampleRows = []) {
        const cells = (0, german_common_1.detectCells)(headers, sampleRows);
        return (cells.includes('auftragskonto') &&
            cells.includes('valutadatum') &&
            cells.includes('beguenstigter/zahlungspflichtiger'));
    }
    parse(text, _opts) {
        const { rows, headers } = (0, german_common_1.parseTable)(text, ['auftragskonto', 'buchungstag', 'betrag']);
        const parsed = rows
            .map((r, i) => {
            if ((r['Info'] ?? '').toLowerCase().includes('vorgemerkt'))
                return null;
            return (0, german_common_1.germanRow)(i, {
                date: (0, german_common_1.parseGermanDate)(r['Buchungstag']),
                amount: (0, german_common_1.parseGermanAmount)(r['Betrag']),
                currency: r['Waehrung'],
                counterparty: r['Beguenstigter/Zahlungspflichtiger'],
                purpose: r['Verwendungszweck'] || r['Buchungstext'],
            });
        })
            .filter(german_common_1.notNull);
        return { rows: parsed, detectedHeaders: headers };
    }
}
exports.SparkasseParser = SparkasseParser;
//# sourceMappingURL=sparkasse.parser.js.map