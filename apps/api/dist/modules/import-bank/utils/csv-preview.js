"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.peekHeaders = peekHeaders;
exports.peekSampleRows = peekSampleRows;
exports.countParseFailures = countParseFailures;
const Papa = require("papaparse");
function peekHeaders(text, delimiter = ';') {
    const result = Papa.parse(text, {
        skipEmptyLines: true,
        delimiter,
        preview: 1,
    });
    const first = result.data[0];
    return first ? first.map((h) => String(h).trim()) : [];
}
function peekSampleRows(text, count, delimiter = ';') {
    const result = Papa.parse(text, {
        skipEmptyLines: true,
        delimiter,
        preview: count + 1,
    });
    return result.data.slice(1).map((r) => r.map(String));
}
function countParseFailures(text, importedCount) {
    const totalRows = text.split('\n').filter((l) => l.trim().length > 0).length - 1;
    return Math.max(0, totalRows - importedCount);
}
//# sourceMappingURL=csv-preview.js.map