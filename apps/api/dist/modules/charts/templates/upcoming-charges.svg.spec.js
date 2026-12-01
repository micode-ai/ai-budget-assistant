"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const upcoming_charges_svg_1 = require("./upcoming-charges.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const row = (i, name = `Netflix ${i}`) => ({
    date: `2026-12-${String(i + 1).padStart(2, '0')}`,
    dateLabel: `${i + 1} gru`,
    name,
    amount: 10 * (i + 1),
    source: (i % 2 ? 'recurring' : 'subscription'),
});
const data = {
    kind: 'upcoming_charges',
    total: 1234.5,
    rows: [row(0, 'Spotify 🎵'), row(1), row(2)],
    moreCount: 0,
};
describe('buildUpcomingChargesSvg', () => {
    const svg = (0, upcoming_charges_svg_1.buildUpcomingChargesSvg)(data, ctx);
    it('draws a dated row per charge with name and amount, and the total as headline', () => {
        expect(svg).toContain('1 gru');
        expect(svg).toContain('Netflix 1');
        expect(svg).toMatch(/1\s?234,50\s?zł/);
        expect(svg.match(/data-charge="/g)).toHaveLength(3);
    });
    it('strips emoji from names', () => {
        expect(svg).not.toContain('🎵');
        expect(svg).toContain('Spotify');
    });
    it('caps at 7 rows and shows the +N more line only when moreCount > 0', () => {
        const many = { ...data, rows: Array.from({ length: 12 }, (_, i) => row(i)), moreCount: 5 };
        const s = (0, upcoming_charges_svg_1.buildUpcomingChargesSvg)(many, ctx);
        expect(s.match(/data-charge="/g)).toHaveLength(7);
        expect(s).toContain('data-more="1"');
        expect(svg).not.toContain('data-more');
    });
    it('has no NaN', () => {
        expect(svg).not.toContain('NaN');
    });
});
//# sourceMappingURL=upcoming-charges.svg.spec.js.map