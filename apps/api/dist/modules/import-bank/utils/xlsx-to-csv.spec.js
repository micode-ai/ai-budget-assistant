"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ExcelJS = require("exceljs");
const xlsx_to_csv_1 = require("./xlsx-to-csv");
async function buildWorkbook(rows, sheetName = 'Sheet1') {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(sheetName);
    rows.forEach((r) => ws.addRow(r));
    return Buffer.from(await wb.xlsx.writeBuffer());
}
describe('isXlsxBuffer', () => {
    it('accepts a real workbook', async () => {
        expect((0, xlsx_to_csv_1.isXlsxBuffer)(await buildWorkbook([['a']]))).toBe(true);
    });
    it('rejects CSV text', () => {
        expect((0, xlsx_to_csv_1.isXlsxBuffer)(Buffer.from('Data;Kwota\n2026-01-01;-12,00'))).toBe(false);
    });
    it('rejects a PDF', () => {
        expect((0, xlsx_to_csv_1.isXlsxBuffer)(Buffer.from('%PDF-1.7\n...'))).toBe(false);
    });
    it('rejects a truncated buffer', () => {
        expect((0, xlsx_to_csv_1.isXlsxBuffer)(Buffer.from([0x50]))).toBe(false);
    });
});
describe('xlsxToCsv', () => {
    it('converts the first sheet to semicolon-delimited CSV', async () => {
        const buf = await buildWorkbook([
            ['Data operacji', 'Kwota', 'Opis'],
            ['2026-01-01', -12.5, 'Sklep'],
            ['2026-01-02', 40, 'Zwrot'],
        ]);
        const csv = await (0, xlsx_to_csv_1.xlsxToCsv)(buf);
        expect(csv.split('\n')[0]).toBe('Data operacji;Kwota;Opis');
        expect(csv.split('\n')[1]).toBe('2026-01-01;-12.5;Sklep');
    });
    it('quotes cells containing the delimiter', async () => {
        const buf = await buildWorkbook([['Opis'], ['Sklep; Warszawa']]);
        const csv = await (0, xlsx_to_csv_1.xlsxToCsv)(buf);
        expect(csv.split('\n')[1]).toBe('"Sklep; Warszawa"');
    });
    it('skips leading blank rows so the header row lands first', async () => {
        const buf = await buildWorkbook([[], [], ['Data', 'Kwota'], ['2026-01-01', -5]]);
        const csv = await (0, xlsx_to_csv_1.xlsxToCsv)(buf);
        expect(csv.split('\n')[0]).toBe('Data;Kwota');
    });
    it('throws a typed error on a workbook with no sheets', async () => {
        const wb = new ExcelJS.Workbook();
        const empty = Buffer.from(await wb.xlsx.writeBuffer());
        await expect((0, xlsx_to_csv_1.xlsxToCsv)(empty)).rejects.toThrow('XLSX_EMPTY');
    });
    it('converts a typed Date cell (raw Excel serial + date format, as real exports store it) to the correct calendar day', async () => {
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Sheet1');
        ws.addRow(['Data', 'Kwota']);
        const serial = (Date.UTC(2026, 0, 15) - Date.UTC(1899, 11, 30)) / 86400000;
        const row = ws.addRow([serial, -12.5]);
        row.getCell(1).numFmt = 'yyyy-mm-dd';
        const buf = Buffer.from(await wb.xlsx.writeBuffer());
        const csv = await (0, xlsx_to_csv_1.xlsxToCsv)(buf);
        const [dateCell] = csv.split('\n')[1].split(';');
        expect(dateCell).toBe('2026-01-15');
    });
});
//# sourceMappingURL=xlsx-to-csv.spec.js.map