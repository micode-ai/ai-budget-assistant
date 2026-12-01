"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const spending_calendar_svg_1 = require("./spending-calendar.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const cell = (day, amount) => ({ day, amount });
const weeks = [
    [null, null, null, null, null, null, cell(1, 20)],
    [cell(2, 0), cell(3, 120), cell(4, 0), cell(5, 40), cell(6, 0), cell(7, 300), cell(8, 10)],
    [cell(9, 60), cell(10, 5), cell(11, null), cell(12, null), cell(13, null), cell(14, null), cell(15, null)],
    [cell(16, null), cell(17, null), cell(18, null), cell(19, null), cell(20, null), cell(21, null), cell(22, null)],
    [cell(23, null), cell(24, null), cell(25, null), cell(26, null), cell(27, null), cell(28, null), cell(29, null)],
    [cell(30, null), null, null, null, null, null, null],
];
const data = {
    kind: 'spending_calendar',
    title: 'listopad 2026',
    total: 555,
    weekdayLabels: ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'niedz'],
    topWeekday: 5,
    topWeekdayName: 'sobota',
    topDayAmount: 300,
    weeks,
};
describe('buildSpendingCalendarSvg', () => {
    const svg = (0, spending_calendar_svg_1.buildSpendingCalendarSvg)(data, ctx);
    it('headlines the priciest weekday (capitalised) with the top day amount', () => {
        expect(svg).toContain('>Sobota<');
        expect(svg).toMatch(/300,00\s?zł/);
        expect(svg).toContain('LISTOPAD 2026');
    });
    it('draws a cell for every day of the month and none outside it', () => {
        for (const d of [1, 2, 3, 10, 30])
            expect(svg).toContain(`data-day="${d}"`);
        expect(svg.match(/data-day="/g)).toHaveLength(30);
    });
    it('never colours a future day: those cells are outlines (no fill)', () => {
        for (let d = 11; d <= 30; d++) {
            const m = new RegExp(`<rect data-day="${d}" data-future="1"[^>]*>`).exec(svg);
            expect(m).not.toBeNull();
            expect(m[0]).toContain('fill="none"');
            expect(m[0]).toContain('stroke=');
            expect(m[0]).not.toContain('fill-opacity');
        }
        expect(svg.match(/data-future="1"/g)).toHaveLength(20);
        for (let d = 1; d <= 10; d++) {
            expect(new RegExp(`data-day="${d}" data-future`).test(svg)).toBe(false);
        }
    });
    it('intensity follows spend: the top day is the strongest, an empty day is dim', () => {
        const op = (d) => Number(new RegExp(`data-day="${d}"[^>]*fill-opacity="([0-9.]+)"`).exec(svg)[1]);
        expect(op(7)).toBeGreaterThan(op(3));
        expect(op(3)).toBeGreaterThan(op(5));
        expect(op(5)).toBeGreaterThan(op(10));
        expect(op(2)).toBeLessThan(op(10));
        expect(svg).toMatch(/data-day="7" data-level="1"/);
        expect(svg).toMatch(/data-day="2" data-level="0"/);
    });
    it('prints Monday-first weekday headers', () => {
        const idx = data.weekdayLabels.map((l) => svg.indexOf(`>${l}<`));
        expect(idx.every((i) => i >= 0)).toBe(true);
        expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    });
    it('handles a 6-week month and an approx footer', () => {
        const out = (0, spending_calendar_svg_1.buildSpendingCalendarSvg)(data, { ...ctx, fxApproximate: true });
        expect(out.startsWith('<svg')).toBe(true);
        expect(out).toContain('przybliżone');
        expect(out.endsWith('</svg>')).toBe(true);
    });
});
//# sourceMappingURL=spending-calendar.svg.spec.js.map