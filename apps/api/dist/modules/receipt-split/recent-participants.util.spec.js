"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const recent_participants_util_1 = require("./recent-participants.util");
const row = (name, createdAt) => ({ name, createdAt: new Date(createdAt) });
describe('dedupeRecentParticipantNames', () => {
    it('returns names in the order given (caller is responsible for DESC-by-createdAt ordering)', () => {
        const rows = [row('Alice', '2026-01-03'), row('Bob', '2026-01-02'), row('Carol', '2026-01-01')];
        expect((0, recent_participants_util_1.dedupeRecentParticipantNames)(rows, 10)).toEqual(['Alice', 'Bob', 'Carol']);
    });
    it('dedupes case-insensitively and by trimmed whitespace, keeping the FIRST (most recent) occurrence', () => {
        const rows = [
            row('Alice', '2026-01-05'),
            row('bob', '2026-01-04'),
            row('  Alice  ', '2026-01-03'),
            row('BOB', '2026-01-02'),
        ];
        expect((0, recent_participants_util_1.dedupeRecentParticipantNames)(rows, 10)).toEqual(['Alice', 'bob']);
    });
    it('caps the result at `limit`, keeping only the earliest (most recent) distinct names', () => {
        const rows = [row('A', '2026-01-05'), row('B', '2026-01-04'), row('C', '2026-01-03'), row('D', '2026-01-02')];
        expect((0, recent_participants_util_1.dedupeRecentParticipantNames)(rows, 2)).toEqual(['A', 'B']);
    });
    it('skips a blank (post-trim) name', () => {
        const rows = [row('   ', '2026-01-02'), row('Alice', '2026-01-01')];
        expect((0, recent_participants_util_1.dedupeRecentParticipantNames)(rows, 10)).toEqual(['Alice']);
    });
    it('returns an empty array for no rows', () => {
        expect((0, recent_participants_util_1.dedupeRecentParticipantNames)([], 10)).toEqual([]);
    });
});
describe('resolveRecentParticipantsLimit', () => {
    it('parses a valid numeric string', () => {
        expect((0, recent_participants_util_1.resolveRecentParticipantsLimit)('5')).toBe(5);
    });
    it('truncates a fractional value', () => {
        expect((0, recent_participants_util_1.resolveRecentParticipantsLimit)('5.9')).toBe(5);
    });
    it('falls back to the default for undefined/missing input', () => {
        expect((0, recent_participants_util_1.resolveRecentParticipantsLimit)(undefined)).toBe(recent_participants_util_1.RECENT_PARTICIPANTS_DEFAULT_LIMIT);
    });
    it('falls back to the default for a non-numeric string', () => {
        expect((0, recent_participants_util_1.resolveRecentParticipantsLimit)('abc')).toBe(recent_participants_util_1.RECENT_PARTICIPANTS_DEFAULT_LIMIT);
    });
    it('falls back to the default for zero or negative values', () => {
        expect((0, recent_participants_util_1.resolveRecentParticipantsLimit)('0')).toBe(recent_participants_util_1.RECENT_PARTICIPANTS_DEFAULT_LIMIT);
        expect((0, recent_participants_util_1.resolveRecentParticipantsLimit)('-3')).toBe(recent_participants_util_1.RECENT_PARTICIPANTS_DEFAULT_LIMIT);
    });
    it('clamps a value above the max down to the max', () => {
        expect((0, recent_participants_util_1.resolveRecentParticipantsLimit)('999')).toBe(recent_participants_util_1.RECENT_PARTICIPANTS_MAX_LIMIT);
    });
});
//# sourceMappingURL=recent-participants.util.spec.js.map