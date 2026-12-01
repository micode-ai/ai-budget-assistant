"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const polish_date_1 = require("./polish-date");
describe('parsePolishDate', () => {
    it('parses YYYY-MM-DD', () => {
        expect((0, polish_date_1.parsePolishDate)('2026-01-15')).toBe('2026-01-15');
    });
    it('parses DD-MM-YYYY', () => {
        expect((0, polish_date_1.parsePolishDate)('15-01-2026')).toBe('2026-01-15');
    });
    it('parses DD.MM.YYYY', () => {
        expect((0, polish_date_1.parsePolishDate)('15.01.2026')).toBe('2026-01-15');
    });
    it('parses DD/MM/YYYY', () => {
        expect((0, polish_date_1.parsePolishDate)('15/01/2026')).toBe('2026-01-15');
    });
    it('honors explicit dateFormat override', () => {
        expect((0, polish_date_1.parsePolishDate)('01-02-2026', 'DD-MM-YYYY')).toBe('2026-02-01');
    });
    it('returns empty string for unparseable input', () => {
        expect((0, polish_date_1.parsePolishDate)('not a date')).toBe('');
        expect((0, polish_date_1.parsePolishDate)('')).toBe('');
    });
    it('rejects a calendar date that does not exist instead of emitting it', () => {
        expect((0, polish_date_1.parsePolishDate)('01/13/2019')).toBe('');
        expect((0, polish_date_1.parsePolishDate)('31.02.2024')).toBe('');
        expect((0, polish_date_1.parsePolishDate)('2024-13-01')).toBe('');
        expect((0, polish_date_1.parsePolishDate)('2024-02-30', 'YYYY-MM-DD')).toBe('');
        expect((0, polish_date_1.parsePolishDate)('29.02.2024')).toBe('2024-02-29');
    });
    it('parses an explicit MM/DD/YYYY', () => {
        expect((0, polish_date_1.parsePolishDate)('01/13/2019', 'MM/DD/YYYY')).toBe('2019-01-13');
        expect((0, polish_date_1.parsePolishDate)('1/3/2019', 'MM/DD/YYYY')).toBe('2019-01-03');
        expect((0, polish_date_1.parsePolishDate)('13/01/2019', 'MM/DD/YYYY')).toBe('');
    });
});
describe('inferSlashDateOrder', () => {
    it('is month-first when a second component exceeds 12 and no first one does', () => {
        expect((0, polish_date_1.inferSlashDateOrder)(['01/03/2019', '01/13/2019'])).toBe('MM/DD/YYYY');
    });
    it('stays day-first when a first component exceeds 12', () => {
        expect((0, polish_date_1.inferSlashDateOrder)(['13/01/2019', '01/03/2019'])).toBe('auto');
    });
    it('stays day-first when the file is ambiguous throughout or has ISO dates', () => {
        expect((0, polish_date_1.inferSlashDateOrder)(['01/02/2019', '03/04/2019'])).toBe('auto');
        expect((0, polish_date_1.inferSlashDateOrder)(['2019-01-13', ''])).toBe('auto');
    });
});
//# sourceMappingURL=polish-date.spec.js.map