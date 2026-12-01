"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mvm = void 0;
const month_vs_month_svg_1 = require("./month-vs-month.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const cum = (n, k) => Array.from({ length: n }, (_, i) => (i + 1) * k);
exports.mvm = {
    kind: 'month_vs_month',
    currentLabel: 'listopad',
    previousLabel: 'październik',
    currentCumulative: cum(29, 129),
    previousCumulative: cum(30, 120),
    dayOfMonth: 29,
    currentTotal: 3741,
    previousToSameDay: 3480,
};
describe('buildMonthVsMonthSvg', () => {
    it('draws two series, previous dashed, current gradient + glow', () => {
        const svg = (0, month_vs_month_svg_1.buildMonthVsMonthSvg)(exports.mvm, ctx);
        const paths = svg.match(/<path data-series="[^"]+"[^>]*>/g);
        expect(paths).toHaveLength(2);
        const prev = paths.find((p) => p.includes('data-series="previous"'));
        const cur = paths.find((p) => p.includes('data-series="current"'));
        expect(prev).toContain('stroke-dasharray');
        expect(cur).not.toContain('stroke-dasharray');
        expect(cur).toContain('url(#lB)');
        expect(svg).toMatch(/<g filter="url\(#glow\)">[\s\S]*data-series="current"/);
    });
    it('puts the end dot on dayOfMonth', () => {
        const svg = (0, month_vs_month_svg_1.buildMonthVsMonthSvg)(exports.mvm, ctx);
        expect(svg.match(/<circle data-end-dot/g)).toHaveLength(1);
        const cx = Number(svg.match(/<circle data-end-dot="1" cx="([\d.]+)"/)[1]);
        const x0 = 22 * 3.6;
        const w = 1080 - 2 * x0;
        expect(cx).toBeCloseTo(x0 + (28 / 29) * w, 0);
    });
    it('shows the previous-month sub line', () => {
        const svg = (0, month_vs_month_svg_1.buildMonthVsMonthSvg)(exports.mvm, ctx);
        expect(svg).toContain('październik do 29 dnia');
    });
    it('handles empty and negative series', () => {
        const svg = (0, month_vs_month_svg_1.buildMonthVsMonthSvg)({ ...exports.mvm, currentCumulative: [-5], previousCumulative: [], dayOfMonth: 1 }, ctx);
        expect(svg).not.toMatch(/NaN|Infinity/);
    });
    it('joins the two month names with the localised "vs" label', () => {
        expect((0, month_vs_month_svg_1.buildMonthVsMonthSvg)(exports.mvm, ctx)).toContain('LISTOPAD VS PAŹDZIERNIK');
    });
});
//# sourceMappingURL=month-vs-month.svg.spec.js.map