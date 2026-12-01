"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const registry_1 = require("./registry");
const fs = require("fs");
const path = require("path");
const delimiter_1 = require("../utils/delimiter");
const Papa = require("papaparse");
describe('parser registry', () => {
    it('has all parsers in detection order', () => {
        expect(registry_1.PARSERS.map((p) => p.id)).toEqual([
            'mbank', 'pko', 'revolut', 'ing', 'millennium', 'pekao', 'erste', 'alior',
            'sparkasse', 'volksbank', 'dkb', 'ing-de', 'comdirect', 'commerzbank', 'n26',
            'monefy', 'wallet', 'moneymanager', 'universal', 'ai',
        ]);
    });
    it('getParserById returns matching parser', () => {
        expect((0, registry_1.getParserById)('mbank')?.displayName).toBe('mBank');
        expect((0, registry_1.getParserById)('universal')?.id).toBe('universal');
        expect((0, registry_1.getParserById)('unknown')).toBeUndefined();
    });
    it('detectParser returns the first bank parser whose detect() is true', () => {
        expect((0, registry_1.detectParser)(['#Data operacji', '#Kwota'])?.id).toBe('mbank');
        expect((0, registry_1.detectParser)(['Data operacji', 'Typ transakcji', 'Kwota', 'Waluta'])?.id).toBe('pko');
        expect((0, registry_1.detectParser)(['Random', 'Headers'])).toBeUndefined();
    });
    it('never auto-detects universal', () => {
        expect((0, registry_1.detectParser)(['anything'])?.id).not.toBe('universal');
    });
    it('CSV detection never returns the PDF-only Erste parser', () => {
        expect((0, registry_1.detectParser)(['Erste Bank Polska S.A.', 'Wyciąg'])?.id).not.toBe('erste');
    });
    it('detectPdfParser finds Erste from statement text lines', () => {
        expect((0, registry_1.detectPdfParser)(['Erste Bank Polska S.A.', 'Wyciąg'])?.id).toBe('erste');
        expect((0, registry_1.detectPdfParser)(['Some random pdf'])).toBeUndefined();
    });
});
describe('detectParser with sniffed delimiter', () => {
    const readFixture = (name) => fs.readFileSync(path.join(__dirname, '__fixtures__', name), 'utf-8');
    const headersOf = (text) => {
        const delimiter = (0, delimiter_1.sniffDelimiter)(text);
        const parsed = Papa.parse(text, { skipEmptyLines: true, delimiter, preview: 1 });
        return (parsed.data[0] ?? []).map((h) => String(h).trim());
    };
    it('now detects Revolut, which a hardcoded semicolon delimiter never could', () => {
        expect((0, registry_1.detectParser)(headersOf(readFixture('revolut.csv')), [])?.id).toBe('revolut');
    });
    it.each([
        ['mbank.csv', 'mbank'],
        ['pko.csv', 'pko'],
        ['ing.csv', 'ing'],
        ['millennium.csv', 'millennium'],
        ['pekao.csv', 'pekao'],
    ])('still detects %s', (fixture, expectedId) => {
        expect((0, registry_1.detectParser)(headersOf(readFixture(fixture)), [])?.id).toBe(expectedId);
    });
});
describe('cross-detection between every CSV fixture and every parser', () => {
    const CSV_FIXTURES = [
        { file: 'mbank.csv', expected: 'mbank' },
        { file: 'pko.csv', expected: 'pko' },
        { file: 'revolut.csv', expected: 'revolut' },
        { file: 'ing.csv', expected: 'ing' },
        { file: 'millennium.csv', expected: 'millennium' },
        { file: 'pekao.csv', expected: 'pekao' },
        { file: 'monefy.csv', expected: 'monefy' },
        { file: 'wallet.csv', expected: 'wallet' },
        { file: 'moneymanager.csv', expected: 'moneymanager' },
        { file: 'moneymanager-simple.csv', expected: 'moneymanager' },
    ];
    function headersOf(file) {
        const text = fs.readFileSync(path.join(__dirname, '__fixtures__', file), 'utf8');
        const delimiter = (0, delimiter_1.sniffDelimiter)(text);
        const parsed = Papa.parse(text, { skipEmptyLines: true, delimiter, preview: 1 });
        return (parsed.data[0] ?? []).map((h) => String(h).trim());
    }
    function claimantsOf(file) {
        const headers = headersOf(file);
        return registry_1.PARSERS.filter((p) => p.id !== 'universal' && p.id !== 'ai' && (p.format ?? 'csv') === 'csv' && p.detect(headers, [])).map((p) => p.id);
    }
    it.each(CSV_FIXTURES)('$file resolves to $expected', ({ file, expected }) => {
        expect(claimantsOf(file)[0]).toBe(expected);
    });
    it.each(CSV_FIXTURES)('no competitor-app parser claims $file unless it owns it', ({ file, expected }) => {
        const COMPETITOR_IDS = ['monefy', 'wallet', 'moneymanager'];
        const wrongfulClaims = claimantsOf(file).filter((id) => COMPETITOR_IDS.includes(id) && id !== expected);
        expect(wrongfulClaims).toEqual([]);
    });
    it('KNOWN PRE-EXISTING OVERLAP: the Pekao detector also matches a PKO export', () => {
        expect(claimantsOf('pko.csv')).toEqual(['pko', 'pekao']);
    });
});
//# sourceMappingURL=registry.spec.js.map