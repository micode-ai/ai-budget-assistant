"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const member_split_svg_1 = require("./member-split.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const data = {
    kind: 'member_split',
    title: 'listopad 2026',
    total: 3000,
    rows: [
        { name: 'Michał', amount: 1800, pct: 60 },
        { name: 'Anna 😀', amount: 1000, pct: 33 },
        { name: 'Staś', amount: 200, pct: 7 },
    ],
};
describe('buildMemberSplitSvg', () => {
    const svg = (0, member_split_svg_1.buildMemberSplitSvg)(data, ctx);
    it('draws a ranked bar and percentage per member', () => {
        expect(svg).toContain('Michał');
        expect(svg).toContain('60%');
        expect(svg).toMatch(/1\s?800,00\s?zł/);
        expect(svg.match(/data-bar="/g)).toHaveLength(3);
    });
    it('strips emoji from member names and has no NaN', () => {
        expect(svg).not.toContain('😀');
        expect(svg).not.toContain('NaN');
    });
    it('shows the month title and total', () => {
        expect(svg).toContain('LISTOPAD 2026');
        expect(svg).toMatch(/3\s?000,00\s?zł/);
    });
});
//# sourceMappingURL=member-split.svg.spec.js.map