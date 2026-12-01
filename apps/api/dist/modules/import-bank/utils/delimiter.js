"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sniffDelimiter = sniffDelimiter;
const Papa = require("papaparse");
const CANDIDATES = [';', ',', '\t', '|'];
function sniffDelimiter(text) {
    if (!text.trim())
        return ';';
    let best = ';';
    let bestScore = 0;
    for (const delimiter of CANDIDATES) {
        const result = Papa.parse(text, {
            skipEmptyLines: true,
            delimiter,
            preview: 5,
        });
        const rows = result.data.filter((r) => Array.isArray(r));
        if (rows.length === 0)
            continue;
        const counts = rows.map((r) => r.length);
        const first = counts[0];
        if (first < 2)
            continue;
        if (!counts.every((c) => c === first))
            continue;
        if (first > bestScore) {
            bestScore = first;
            best = delimiter;
        }
    }
    return best;
}
//# sourceMappingURL=delimiter.js.map