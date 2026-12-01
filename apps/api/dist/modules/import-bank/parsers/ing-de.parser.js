"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IngDeParser = void 0;
const Papa = require("papaparse");
const german_common_1 = require("./german-common");
class IngDeParser {
    constructor() {
        this.id = 'ing-de';
        this.displayName = 'ING Deutschland';
    }
    detect(headers, sampleRows = []) {
        if ((headers[0] ?? '').trim().toLowerCase() === 'umsatzanzeige')
            return true;
        const cells = (0, german_common_1.detectCells)(headers, sampleRows);
        return cells.includes('buchung') && cells.includes('auftraggeber/empfänger');
    }
    parse(text, _opts) {
        const lines = text.split(/\r?\n/);
        const idx = (0, german_common_1.findHeaderLine)(lines, ['buchung;', 'auftraggeber/empf', 'betrag']);
        if (idx < 0)
            return { rows: [], detectedHeaders: [] };
        const table = Papa.parse(lines.slice(idx).join('\n'), {
            skipEmptyLines: true,
            delimiter: ';',
        }).data;
        const header = (table[0] ?? []).map((h) => h.trim().toLowerCase());
        const iDate = header.indexOf('buchung');
        const iParty = header.indexOf('auftraggeber/empfänger');
        const iText = header.indexOf('buchungstext');
        const iPurpose = header.indexOf('verwendungszweck');
        const iAmount = header.indexOf('betrag');
        const rows = table
            .slice(1)
            .map((r, i) => (0, german_common_1.germanRow)(i, {
            date: (0, german_common_1.parseGermanDate)(r[iDate]),
            amount: (0, german_common_1.parseGermanAmount)(r[iAmount]),
            currency: r[iAmount + 1],
            counterparty: (r[iParty] ?? '').replace(/^VISA\s+/i, ''),
            purpose: (iPurpose >= 0 ? r[iPurpose] : '') || r[iText],
        }))
            .filter(german_common_1.notNull);
        return { rows, detectedHeaders: table[0] ?? [] };
    }
}
exports.IngDeParser = IngDeParser;
//# sourceMappingURL=ing-de.parser.js.map