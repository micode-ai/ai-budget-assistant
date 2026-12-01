"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const card_cycle_1 = require("./card-cycle");
const d = (y, m, day) => new Date(y, m - 1, day);
describe('card-cycle', () => {
    it('clamps day 31 to the month end', () => {
        expect((0, card_cycle_1.clampDay)(2027, 1, 31)).toBe(28);
        expect((0, card_cycle_1.clampDay)(2028, 1, 30)).toBe(29);
    });
    it('puts the 28th on next month\'s statement when statement day is 12', () => {
        const c = (0, card_cycle_1.currentCycle)(d(2026, 11, 28), 12);
        expect(c.start).toEqual(d(2026, 11, 13));
        expect(c.end).toEqual(d(2026, 12, 12));
    });
    it('the statement day itself closes the current cycle', () => {
        const c = (0, card_cycle_1.currentCycle)(d(2026, 11, 12), 12);
        expect(c.start).toEqual(d(2026, 10, 13));
        expect(c.end).toEqual(d(2026, 11, 12));
    });
    it('handles statement day 31 across a short month', () => {
        const c = (0, card_cycle_1.currentCycle)(d(2027, 2, 10), 31);
        expect(c.start).toEqual(d(2027, 2, 1));
        expect(c.end).toEqual(d(2027, 2, 28));
    });
    it('crosses a year boundary', () => {
        const c = (0, card_cycle_1.currentCycle)(d(2026, 12, 20), 5);
        expect(c.start).toEqual(d(2026, 12, 6));
        expect(c.end).toEqual(d(2027, 1, 5));
    });
    it('lastClosedCycle is the cycle before the current one', () => {
        const c = (0, card_cycle_1.lastClosedCycle)(d(2026, 11, 28), 12);
        expect(c.start).toEqual(d(2026, 10, 13));
        expect(c.end).toEqual(d(2026, 11, 12));
    });
    it('due date is the first due day strictly after the statement', () => {
        expect((0, card_cycle_1.nextDueDate)(d(2026, 11, 12), 27)).toEqual(d(2026, 11, 27));
        expect((0, card_cycle_1.nextDueDate)(d(2026, 11, 20), 5)).toEqual(d(2026, 12, 5));
        expect((0, card_cycle_1.nextDueDate)(d(2026, 11, 12), 12)).toEqual(d(2026, 12, 12));
    });
    it('daysUntil counts calendar days', () => {
        expect((0, card_cycle_1.daysUntil)(d(2026, 11, 24), d(2026, 11, 27))).toBe(3);
        expect((0, card_cycle_1.daysUntil)(d(2026, 11, 27), d(2026, 11, 24))).toBe(-3);
    });
});
//# sourceMappingURL=card-cycle.spec.js.map