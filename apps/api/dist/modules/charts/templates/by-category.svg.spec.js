"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const by_category_svg_1 = require("./by-category.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const data = {
    kind: 'by_category',
    title: 'Kategorie · listopad',
    total: 3741,
    rows: [
        { name: 'Jedzenie', amount: 1200, pct: 32 },
        { name: 'Transport', amount: 800, pct: 21 },
        { name: 'Inne', amount: 300, pct: 8 },
    ],
};
describe('buildByCategorySvg', () => {
    it('renders rows in order with amount and pct', () => {
        const svg = (0, by_category_svg_1.buildByCategorySvg)(data, ctx);
        const names = ['Jedzenie', 'Transport', 'Inne'].map((n) => svg.indexOf(n));
        expect(names.every((i) => i >= 0)).toBe(true);
        expect([...names].sort((a, b) => a - b)).toEqual(names);
        expect(svg).toContain('32%');
        expect(svg).toContain('21%');
        expect(svg).toMatch(/1\s?200,00\s?zł/);
    });
    it('escapes and truncates hostile names', () => {
        const name = '<Jedzenie & napoje> 🍕 bardzo długa nazwa kategorii';
        const svg = (0, by_category_svg_1.buildByCategorySvg)({ ...data, rows: [{ name, amount: 10, pct: 1 }] }, ctx);
        expect(svg).not.toContain('<J');
        expect(svg).toContain('&lt;Jedzenie &amp; napoje&gt; b…');
        expect(svg).not.toContain('kategorii');
        expect(svg).not.toContain('🍕');
    });
    it('strips emoji from names and falls back when nothing is left', () => {
        const svg = (0, by_category_svg_1.buildByCategorySvg)({
            ...data,
            rows: [
                { name: '🍕 Jedzenie', amount: 10, pct: 1 },
                { name: '👨‍👩‍👧 🏳️‍🌈', amount: 5, pct: 1 },
            ],
        }, ctx);
        expect(svg).toContain('>Jedzenie<');
        expect(svg).toContain('>Bez kategorii<');
        expect(svg).not.toMatch(/\p{Extended_Pictographic}/u);
    });
    it('escapes the title passed through header()', () => {
        const svg = (0, by_category_svg_1.buildByCategorySvg)({ ...data, title: 'a <&> b' }, ctx);
        expect(svg).toContain('A &lt;&amp;&gt; B');
    });
    it('never emits negative geometry', () => {
        const svg = (0, by_category_svg_1.buildByCategorySvg)({ ...data, rows: [{ name: 'Zwrot', amount: -50, pct: 0 }] }, ctx);
        expect(svg).not.toMatch(/(width|height)="-/);
        expect(svg).not.toMatch(/NaN/);
    });
    it('draws at most 7 rows', () => {
        const rows = Array.from({ length: 9 }, (_, i) => ({ name: `C${i}`, amount: 10, pct: 10 }));
        const svg = (0, by_category_svg_1.buildByCategorySvg)({ kind: 'by_category', title: 't', total: 90, rows }, { lang: 'en', currency: 'PLN', locale: 'en', fxApproximate: false });
        expect(svg.match(/<rect data-bar/g)).toHaveLength(7);
    });
});
//# sourceMappingURL=by-category.svg.spec.js.map