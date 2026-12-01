"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const category_trends_svg_1 = require("./category-trends.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const data = {
    kind: 'category_trends',
    total: 4200,
    monthLabel: 'listopad',
    monthLabels: ['cze', 'lip', 'sie', 'wrz', 'paź', 'lis'],
    rows: [
        { name: 'Jedzenie', points: [900, 950, 1000, 980, 1000, 1180], latest: 1180, changePct: 18 },
        { name: 'Transport', points: [300, 280, 310, 300, 320, 150], latest: 150, changePct: -50 },
        { name: 'Rozrywka 🎉', points: [0, 0, 0, 0, 0, 80], latest: 80, changePct: null },
        { name: 'Zero', points: [0, 0, 0, 0, 0, 0], latest: 0, changePct: null },
    ],
};
describe('buildCategoryTrendsSvg', () => {
    const svg = (0, category_trends_svg_1.buildCategoryTrendsSvg)(data, ctx);
    it('draws one sparkline per row with a point per month', () => {
        for (let i = 0; i < 4; i++)
            expect(svg).toContain(`data-spark="${i}"`);
        const pts = /data-spark="0"[^>]*points="([^"]+)"/.exec(svg)[1].trim().split(/\s+/);
        expect(pts).toHaveLength(6);
    });
    it('shows month axis labels, names, latest amounts and signed changes', () => {
        for (const m of data.monthLabels)
            expect(svg).toContain(`>${m}<`);
        expect(svg).toContain('Jedzenie');
        expect(svg).toMatch(/1\s?180,00\s?zł/);
        expect(svg).toContain('+18%');
        expect(svg).toContain('−50%');
    });
    it('strips emoji from names and draws nothing for a null change', () => {
        expect(svg).not.toContain('🎉');
        expect(svg).toContain('Rozrywka');
        expect(svg.match(/data-change="/g)).toHaveLength(2);
    });
    it('a flat zero series stays on the baseline (no NaN)', () => {
        expect(svg).not.toContain('NaN');
        expect(svg).not.toContain('Infinity');
    });
    it('caps at 6 rows', () => {
        const many = {
            ...data,
            rows: Array.from({ length: 9 }, (_, i) => ({ ...data.rows[0], name: `K${i}` })),
        };
        const out = (0, category_trends_svg_1.buildCategoryTrendsSvg)(many, ctx);
        expect(out.match(/data-spark="/g)).toHaveLength(6);
    });
    it('headlines the latest-month total', () => {
        expect(svg).toMatch(/4\s?200,00\s?zł/);
    });
    it('marks the running month with a hollow end dot and keeps labels aligned with points', () => {
        expect(svg.match(/data-partial="1"[^>]*fill="#0E0F17"/g)).toHaveLength(4);
        const labelX = Number(/x="([0-9.]+)" y="[0-9.]+" text-anchor="middle" font-size="[0-9.]+" fill="#6B7190">cze</.exec(svg)[1]);
        const firstPointX = Number(/data-spark="0" points="([0-9.]+),/.exec(svg)[1]);
        expect(labelX).toBeCloseTo(firstPointX, 1);
    });
    it('never draws more labels than points: both are aligned on the latest month (length mismatch)', () => {
        const out = (0, category_trends_svg_1.buildCategoryTrendsSvg)({ ...data, monthLabels: [...data.monthLabels, 'extra'] }, ctx);
        expect(out.match(/text-anchor="middle" font-size="28.8"/g)).toHaveLength(6);
        expect(out).toContain('>extra<');
        expect(out).not.toContain('>cze<');
        const short = (0, category_trends_svg_1.buildCategoryTrendsSvg)({ ...data, rows: data.rows.map((r) => ({ ...r, points: r.points.slice(1) })) }, ctx);
        expect(short.match(/text-anchor="middle" font-size="28.8"/g)).toHaveLength(5);
        expect(short).not.toContain('>cze<');
        expect(/data-spark="0" points="([^"]+)"/.exec(short)[1].split(' ')).toHaveLength(5);
    });
});
//# sourceMappingURL=category-trends.svg.spec.js.map