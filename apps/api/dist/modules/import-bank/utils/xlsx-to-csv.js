"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isXlsxBuffer = isXlsxBuffer;
exports.xlsxToCsv = xlsxToCsv;
const ExcelJS = require("exceljs");
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04];
function isXlsxBuffer(buf) {
    if (!buf || buf.length < 4)
        return false;
    for (let i = 0; i < ZIP_MAGIC.length; i++) {
        if (buf[i] !== ZIP_MAGIC[i])
            return false;
    }
    return buf.includes('xl/', 0, 'latin1');
}
const escapeCell = (value) => /[;"\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
const cellToString = (value) => {
    if (value === null || value === undefined)
        return '';
    if (value instanceof Date)
        return value.toISOString().slice(0, 10);
    if (typeof value === 'object') {
        const rich = value;
        if (Array.isArray(rich.richText))
            return rich.richText.map((p) => p.text).join('');
        if (rich.result !== undefined)
            return cellToString(rich.result);
        if (rich.text !== undefined)
            return String(rich.text);
        return '';
    }
    return String(value);
};
async function xlsxToCsv(buf) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buf);
    const sheet = workbook.worksheets[0];
    if (!sheet)
        throw new Error('XLSX_EMPTY');
    const lines = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
        const values = row.values.slice(1);
        const cells = values.map((v) => escapeCell(cellToString(v)));
        if (cells.every((c) => c === ''))
            return;
        lines.push(cells.join(';'));
    });
    if (lines.length === 0)
        throw new Error('XLSX_EMPTY');
    return lines.join('\n');
}
//# sourceMappingURL=xlsx-to-csv.js.map