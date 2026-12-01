"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ComdirectParser = void 0;
const german_common_1 = require("./german-common");
const LABELS = ['Auftraggeber:', 'Empfänger:', 'Zahlungspflichtiger:', 'Kto/IBAN:', 'BLZ/BIC:', 'Buchungstext:', 'Ref.'];
function field(text, label) {
    const start = text.indexOf(label);
    if (start < 0)
        return '';
    const rest = text.slice(start + label.length);
    const ends = LABELS.map((l) => rest.indexOf(l)).filter((i) => i >= 0);
    return (0, german_common_1.clean)(ends.length ? rest.slice(0, Math.min(...ends)) : rest);
}
class ComdirectParser {
    constructor() {
        this.id = 'comdirect';
        this.displayName = 'comdirect';
    }
    detect(headers, sampleRows = []) {
        const cells = (0, german_common_1.detectCells)(headers, sampleRows);
        if (cells.includes('wertstellung (valuta)') && cells.some((c) => c.startsWith('umsatz in ')))
            return true;
        return (cells.some((c) => c.startsWith('umsätze ')) &&
            cells.some((c) => c.startsWith('zeitraum:')) &&
            cells.includes('neuer kontostand'));
    }
    parse(text, _opts) {
        const { rows, headers } = (0, german_common_1.parseTable)(text, ['buchungstag', 'wertstellung (valuta)']);
        const amountCol = headers.find((h) => h.toLowerCase().startsWith('umsatz in ')) ?? 'Umsatz in EUR';
        const currency = amountCol.slice('Umsatz in '.length);
        const parsed = rows
            .map((r, i) => {
            const raw = r['Buchungstext'] ?? '';
            const party = field(raw, 'Auftraggeber:') || field(raw, 'Empfänger:') || field(raw, 'Zahlungspflichtiger:');
            const purpose = field(raw, 'Buchungstext:') || (party ? '' : (0, german_common_1.clean)(raw));
            return (0, german_common_1.germanRow)(i, {
                date: (0, german_common_1.parseGermanDate)(r['Buchungstag']),
                amount: (0, german_common_1.parseGermanAmount)(r[amountCol]),
                currency,
                counterparty: party,
                purpose: purpose || r['Vorgang'],
            });
        })
            .filter(german_common_1.notNull);
        return { rows: parsed, detectedHeaders: headers };
    }
}
exports.ComdirectParser = ComdirectParser;
//# sourceMappingURL=comdirect.parser.js.map