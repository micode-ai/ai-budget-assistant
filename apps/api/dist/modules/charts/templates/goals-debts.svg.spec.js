"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const goals_debts_svg_1 = require("./goals-debts.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const goal = (i, pct) => ({
    name: `Cel ${i}`,
    current: pct * 100,
    target: 10000,
    pct,
});
const data = {
    kind: 'goals_debts',
    goals: [goal(1, 45), goal(2, 100), goal(3, 10)],
    debts: {
        lentRemaining: 1500,
        borrowedRemaining: 400,
        top: [
            { name: 'Kuba 🙂', remaining: 1000, direction: 'lent' },
            { name: 'Ola', remaining: 400, direction: 'borrowed' },
        ],
    },
};
describe('buildGoalsDebtsSvg', () => {
    const both = (0, goals_debts_svg_1.buildGoalsDebtsSvg)(data, ctx);
    it('draws goal bars (never wider than the track) and the debt block', () => {
        expect(both.match(/data-goal="/g)).toHaveLength(3);
        expect(both).toContain('data-debts="1"');
        expect(both).toContain('Kuba');
        expect(both).not.toContain('🙂');
        expect(both).toContain('45%');
    });
    it('caps a bar at the full track even for pct > 100', () => {
        const over = (0, goals_debts_svg_1.buildGoalsDebtsSvg)({ ...data, goals: [goal(1, 120)] }, ctx);
        const track = Number(/data-goal-track="0"[^>]*width="([\d.]+)"/.exec(over)[1]);
        const fill = Number(/data-goal-fill="0"[^>]*width="([\d.]+)"/.exec(over)[1]);
        expect(fill).toBeLessThanOrEqual(track);
        expect(over).toContain('100%');
        expect(over).not.toContain('120%');
    });
    it('caps goals at 4 and top debts at 3', () => {
        const many = {
            ...data,
            goals: Array.from({ length: 8 }, (_, i) => goal(i, 50)),
            debts: {
                ...data.debts,
                top: Array.from({ length: 6 }, (_, i) => ({ name: `D${i}`, remaining: 10, direction: 'lent' })),
            },
        };
        const s = (0, goals_debts_svg_1.buildGoalsDebtsSvg)(many, ctx);
        expect(s.match(/data-goal="/g)).toHaveLength(4);
        expect(s.match(/data-debt-row="/g)).toHaveLength(3);
    });
    it('omits an absent block', () => {
        const goalsOnly = (0, goals_debts_svg_1.buildGoalsDebtsSvg)({ ...data, debts: null }, ctx);
        expect(goalsOnly).not.toContain('data-debts');
        expect(goalsOnly).toContain('data-goal="0"');
        const debtsOnly = (0, goals_debts_svg_1.buildGoalsDebtsSvg)({ ...data, goals: [] }, ctx);
        expect(debtsOnly).not.toContain('data-goal=');
        expect(debtsOnly).toContain('data-debts="1"');
        expect(goalsOnly).not.toContain('NaN');
        expect(debtsOnly).not.toContain('NaN');
    });
});
//# sourceMappingURL=goals-debts.svg.spec.js.map