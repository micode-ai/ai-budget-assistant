"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const timezone_1 = require("./timezone");
const startOfSeptemberInWarsaw = new Date('2026-08-31T22:00:00.000Z');
describe('calendarPartsInTimezone', () => {
    it('reads an instant as the calendar day the user is on, not the server', () => {
        expect((0, timezone_1.calendarPartsInTimezone)(startOfSeptemberInWarsaw, 'Europe/Warsaw')).toEqual({
            year: 2026,
            month: 9,
            day: 1,
        });
    });
    it('gives DIFFERENT answers for two timezones on the same instant', () => {
        const warsaw = (0, timezone_1.calendarPartsInTimezone)(startOfSeptemberInWarsaw, 'Europe/Warsaw');
        const honolulu = (0, timezone_1.calendarPartsInTimezone)(startOfSeptemberInWarsaw, 'Pacific/Honolulu');
        expect(warsaw).toEqual({ year: 2026, month: 9, day: 1 });
        expect(honolulu).toEqual({ year: 2026, month: 8, day: 31 });
        expect(warsaw).not.toEqual(honolulu);
    });
    it('still answers in UTC when that is the timezone', () => {
        expect((0, timezone_1.calendarPartsInTimezone)(startOfSeptemberInWarsaw, 'UTC')).toEqual({
            year: 2026,
            month: 8,
            day: 31,
        });
    });
    it('crosses the other way for a western timezone', () => {
        expect((0, timezone_1.calendarPartsInTimezone)(new Date('2026-09-01T02:00:00.000Z'), 'America/New_York')).toEqual({
            year: 2026,
            month: 8,
            day: 31,
        });
    });
    it('falls back to UTC rather than throwing on a bad timezone', () => {
        expect((0, timezone_1.calendarPartsInTimezone)(startOfSeptemberInWarsaw, 'Mars/Olympus_Mons')).toEqual({
            year: 2026,
            month: 8,
            day: 31,
        });
    });
    it('treats null and empty as UTC', () => {
        expect((0, timezone_1.calendarPartsInTimezone)(startOfSeptemberInWarsaw, null).month).toBe(8);
        expect((0, timezone_1.calendarPartsInTimezone)(startOfSeptemberInWarsaw, '').month).toBe(8);
    });
});
describe('formatInTimezone', () => {
    it('names the month the user is in, and a different one elsewhere', () => {
        expect((0, timezone_1.formatInTimezone)(startOfSeptemberInWarsaw, 'Europe/Warsaw', 'en-US', { month: 'long' })).toBe('September');
        expect((0, timezone_1.formatInTimezone)(startOfSeptemberInWarsaw, 'Pacific/Honolulu', 'en-US', { month: 'long' })).toBe('August');
    });
    it('names the server month when the timezone is UTC — the old behaviour', () => {
        expect((0, timezone_1.formatInTimezone)(startOfSeptemberInWarsaw, 'UTC', 'en-US', { month: 'long' })).toBe('August');
    });
});
describe('yearMonthIdInTimezone', () => {
    it('pads the month and uses the user timezone', () => {
        expect((0, timezone_1.yearMonthIdInTimezone)(startOfSeptemberInWarsaw, 'Europe/Warsaw')).toBe('2026-09');
    });
    it('pads a single-digit month', () => {
        expect((0, timezone_1.yearMonthIdInTimezone)(new Date('2026-03-15T12:00:00.000Z'), 'UTC')).toBe('2026-03');
    });
});
//# sourceMappingURL=timezone.spec.js.map