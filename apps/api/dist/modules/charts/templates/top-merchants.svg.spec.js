"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const top_merchants_svg_1 = require("./top-merchants.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const data = {
    kind: 'top_merchants',
    title: 'listopad 2026',
    total: 3741,
    rows: [
        { name: 'Biedronka', amount: 1200, pct: 32 },
        { name: 'Lidl', amount: 800, pct: 21 },
        { name: 'Inne', amount: 300, pct: 8 },
    ],
    noMerchantAmount: 0,
};
describe('buildTopMerchantsSvg', () => {
    it('renders rows in order with amount and pct, and the attributed total as headline', () => {
        const svg = (0, top_merchants_svg_1.buildTopMerchantsSvg)(data, ctx);
        const names = ['Biedronka', 'Lidl', 'Inne'].map((n) => svg.indexOf(n));
        expect(names.every((i) => i >= 0)).toBe(true);
        expect([...names].sort((a, b) => a - b)).toEqual(names);
        expect(svg).toContain('32%');
        expect(svg).toMatch(/3\s?741,00\s?zł/);
    });
    it('caps at 7 rows', () => {
        const rows = Array.from({ length: 12 }, (_, i) => ({ name: `M${i}`, amount: 100 - i, pct: 8 }));
        const svg = (0, top_merchants_svg_1.buildTopMerchantsSvg)({ ...data, rows }, ctx);
        expect(svg).toContain('data-bar="6"');
        expect(svg).not.toContain('data-bar="7"');
    });
    it('shows the no-merchant footnote only when there is such spend', () => {
        expect((0, top_merchants_svg_1.buildTopMerchantsSvg)(data, ctx)).not.toContain('bez sprzedawcy');
        const svg = (0, top_merchants_svg_1.buildTopMerchantsSvg)({ ...data, noMerchantAmount: 250 }, ctx);
        expect(svg).toMatch(/bez sprzedawcy: 250,00\s?zł/);
    });
    it('escapes, strips emoji from and truncates merchant names; falls back when nothing is left', () => {
        const svg = (0, top_merchants_svg_1.buildTopMerchantsSvg)({
            ...data,
            rows: [
                { name: '<Żabka & Co> 🍕 bardzo długa nazwa sklepu', amount: 10, pct: 50 },
                { name: '🏪', amount: 5, pct: 50 },
            ],
        }, ctx);
        expect(svg).not.toContain('<Ż');
        expect(svg).toContain('&lt;Żabka &amp; Co&gt; bardzo d…');
        expect(svg).not.toContain('sklepu');
        expect(svg).not.toMatch(/\p{Extended_Pictographic}/u);
        expect(svg).toContain('>Bez nazwy<');
    });
    it('with the footnote and the approximate note, 7 rows still clear the footer and the first row clears the footnote', () => {
        const rows = Array.from({ length: 7 }, (_, i) => ({ name: `M${i}`, amount: 100 - i, pct: 14 }));
        const svg = (0, top_merchants_svg_1.buildTopMerchantsSvg)({ ...data, rows, noMerchantAmount: 99 }, { ...ctx, fxApproximate: true });
        const bar = /data-bar="6" x="[0-9.]+" y="([0-9.]+)" width="[0-9.]+" height="([0-9.]+)"/.exec(svg);
        const bottom = Number(bar[1]) + Number(bar[2]);
        const approxTop = 1350 - 38 * 3.6 - 8.5 * 3.6 * 0.75;
        expect(bottom).toBeLessThan(approxTop);
        const first = /<text x="[0-9.]+" y="([0-9.]+)" font-size="39.6"[^>]*>M0</.exec(svg);
        expect(Number(first[1]) - 96 * 3.6).toBeGreaterThanOrEqual(20 * 3.6);
    });
});
//# sourceMappingURL=top-merchants.svg.spec.js.map