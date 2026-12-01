"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const digest_schedule_util_1 = require("../digest-schedule.util");
describe('localParts', () => {
    it('reads weekday and hour in the user time zone', () => {
        expect((0, digest_schedule_util_1.localParts)(new Date('2026-09-28T06:30:00Z'), 'Europe/Warsaw')).toEqual({ weekday: 1, hour: 8, date: '2026-09-28' });
    });
    it('falls back to UTC for an invalid zone', () => {
        expect((0, digest_schedule_util_1.localParts)(new Date('2026-09-28T06:30:00Z'), 'Not/AZone')).toEqual({ weekday: 1, hour: 6, date: '2026-09-28' });
    });
    it('handles a date line crossing', () => {
        expect((0, digest_schedule_util_1.localParts)(new Date('2026-10-04T23:30:00Z'), 'Pacific/Auckland').weekday).toBe(1);
    });
});
describe('isoWeekKey', () => {
    it('uses the local date', () => {
        expect((0, digest_schedule_util_1.isoWeekKey)(new Date('2026-09-28T06:30:00Z'), 'Europe/Warsaw')).toBe('2026-W40');
        expect((0, digest_schedule_util_1.isoWeekKey)(new Date('2027-01-01T12:00:00Z'), 'UTC')).toBe('2026-W53');
    });
    it('pins ISO week year boundaries (Sun=0 weekday bug)', () => {
        expect((0, digest_schedule_util_1.isoWeekKey)(new Date('2027-01-03T12:00:00Z'), 'UTC')).toBe('2026-W53');
        expect((0, digest_schedule_util_1.isoWeekKey)(new Date('2027-01-04T12:00:00Z'), 'UTC')).toBe('2027-W01');
    });
});
describe('isDue', () => {
    const base = { timeZone: 'Europe/Warsaw', day: 1, hour: 8, lastSentAt: null };
    it('is due in the chosen local hour of the chosen weekday', () => {
        expect((0, digest_schedule_util_1.isDue)({ ...base, now: new Date('2026-09-28T06:05:00Z') })).toBe(true);
        expect((0, digest_schedule_util_1.isDue)({ ...base, now: new Date('2026-09-28T07:05:00Z') })).toBe(false);
        expect((0, digest_schedule_util_1.isDue)({ ...base, now: new Date('2026-09-29T06:05:00Z') })).toBe(false);
    });
    it('is not due within 6 days of the last send', () => {
        expect((0, digest_schedule_util_1.isDue)({ ...base, now: new Date('2026-09-28T06:05:00Z'), lastSentAt: new Date('2026-09-23T06:05:00Z') })).toBe(false);
        expect((0, digest_schedule_util_1.isDue)({ ...base, now: new Date('2026-09-28T06:05:00Z'), lastSentAt: new Date('2026-09-21T06:05:00Z') })).toBe(true);
    });
    it('follows local time across a DST switch (New York)', () => {
        const ny = { timeZone: 'America/New_York', day: 1, hour: 8, lastSentAt: null };
        expect((0, digest_schedule_util_1.isDue)({ ...ny, now: new Date('2026-10-26T12:10:00Z') })).toBe(true);
        expect((0, digest_schedule_util_1.isDue)({ ...ny, now: new Date('2026-11-02T12:10:00Z') })).toBe(false);
        expect((0, digest_schedule_util_1.isDue)({ ...ny, now: new Date('2026-11-02T13:10:00Z') })).toBe(true);
    });
});
//# sourceMappingURL=digest-schedule.util.spec.js.map