"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const budgets_svg_1 = require("./budgets.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const data = {
    kind: 'budgets',
    rows: [
        { name: 'Jedzenie', spent: 1200, limit: 1000, projected: 1500, elapsedFraction: 0.5 },
        { name: 'Transport', spent: 200, limit: 800, projected: 400, elapsedFraction: 0.5 },
    ],
};
describe('buildBudgetsSvg', () => {
    it('uses the danger colour only for the overspent row', () => {
        const svg = (0, budgets_svg_1.buildBudgetsSvg)(data, ctx);
        expect(svg).toMatch(/<rect data-fill="0"[^>]*fill="#E5486B"/);
        expect(svg).toMatch(/<rect data-fill="1"[^>]*fill="url\(#lB\)"/);
    });
    it('draws a today marker at elapsedFraction and a projection tick at projected/limit', () => {
        const svg = (0, budgets_svg_1.buildBudgetsSvg)(data, ctx);
        expect(svg.match(/<line data-today/g)).toHaveLength(2);
        expect(svg.match(/<line data-projection/g)).toHaveLength(2);
        const x0 = 22 * 3.6;
        const w = 1080 - 2 * x0;
        const t = Number(svg.match(/<line data-today="1" x1="([\d.]+)"/)[1]);
        expect(t).toBeCloseTo(x0 + 0.5 * w, 0);
        const p = Number(svg.match(/<line data-projection="1" x1="([\d.]+)"/)[1]);
        expect(p).toBeCloseTo(x0 + 0.5 * w, 0);
    });
    it('caps geometry within the track and clamps negatives', () => {
        const svg = (0, budgets_svg_1.buildBudgetsSvg)({ ...data, rows: [{ name: 'X', spent: -5, limit: 100, projected: 900, elapsedFraction: 2 }] }, ctx);
        expect(svg).not.toMatch(/(width|height)="-/);
        expect(svg).not.toMatch(/NaN|Infinity/);
    });
    it('escapes names', () => {
        const svg = (0, budgets_svg_1.buildBudgetsSvg)({ ...data, rows: [{ ...data.rows[0], name: '<b>&' }] }, ctx);
        expect(svg).toContain('&lt;b&gt;&amp;');
    });
    it('headline is "on track / total" with a localised sub-line, no summed money', () => {
        const svg = (0, budgets_svg_1.buildBudgetsSvg)(data, ctx);
        expect(svg).toContain('>1 / 2</text>');
        expect(svg).toContain('budżety w normie');
        expect(svg).not.toMatch(/wydano z/);
        expect(svg).toMatch(/<line data-legend="today"[^>]*stroke="#FFFFFF"/);
        expect(svg).toMatch(/<line data-legend="forecast"[^>]*stroke-dasharray/);
        expect(svg).not.toContain('| ');
    });
    it('falls back to spent when there is no projection', () => {
        const svg = (0, budgets_svg_1.buildBudgetsSvg)({
            ...data,
            rows: [{ name: 'A', spent: 50, limit: 100, projected: NaN, elapsedFraction: 0.5 }],
        }, ctx);
        expect(svg).toContain('>1 / 1</text>');
    });
    it('draws at most 6 rows', () => {
        const rows = Array.from({ length: 9 }, (_, i) => ({
            name: `B${i}`,
            spent: 10,
            limit: 100,
            projected: 20,
            elapsedFraction: 0.5,
        }));
        const svg = (0, budgets_svg_1.buildBudgetsSvg)({ ...data, rows }, ctx);
        expect(svg.match(/<rect data-fill/g)).toHaveLength(6);
        expect(svg).toContain('>6 / 6</text>');
    });
    it('with 6 rows and the approximate footnote the legend stays clear of the footnote', () => {
        const rows = Array.from({ length: 6 }, (_, i) => ({
            name: `B${i}`,
            spent: 10,
            limit: 100,
            projected: 20,
            elapsedFraction: 0.5,
        }));
        const svg = (0, budgets_svg_1.buildBudgetsSvg)({ ...data, rows }, { ...ctx, fxApproximate: true });
        const legendY = Number(svg.match(/<text x="[\d.]+" y="([\d.]+)"[^>]*>dziś<\/text>/)[1]);
        const noteY = Number(svg.match(/<text x="[\d.]+" y="([\d.]+)"[^>]*>≈ przybliżone/)[1]);
        expect(noteY - legendY).toBeGreaterThanOrEqual(15 * 3.6);
    });
});
//# sourceMappingURL=budgets.svg.spec.js.map