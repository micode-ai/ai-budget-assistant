"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_labels_1 = require("../chart-labels");
const spending_period_svg_1 = require("./spending-period.svg");
const theme_1 = require("./theme");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const data = {
    kind: 'spending_period',
    title: 'Wydatki · listopad',
    total: 3735,
    changePct: 12.4,
    bucket: 'day',
    slotCount: 29,
    average: 128.8,
    buckets: Array.from({ length: 29 }, (_, i) => ({
        label: String(i + 1),
        amount: 100 + i * 3,
        isToday: i === 28,
    })),
};
describe('buildSpendingPeriodSvg', () => {
    it('draws one bar per bucket and highlights today in white', () => {
        const svg = (0, spending_period_svg_1.buildSpendingPeriodSvg)(data, ctx);
        expect(svg.match(/<rect data-bar/g)).toHaveLength(29);
        expect(svg.match(/<rect data-bar[^>]*fill="#FFFFFF"/g)).toHaveLength(1);
        expect(svg).toMatch(/<rect data-bar="28"[^>]*fill="#FFFFFF"/);
    });
    it('lays bars out on the full-window slots: bar width follows slotCount, bar count the elapsed buckets', () => {
        const early = {
            ...data,
            slotCount: 30,
            buckets: [
                { label: '1', amount: 100, isToday: true },
                { label: '2', amount: 80, isToday: false },
            ],
        };
        const svg = (0, spending_period_svg_1.buildSpendingPeriodSvg)(early, ctx);
        expect(svg.match(/<rect data-bar/g)).toHaveLength(2);
        const bw = Number(svg.match(/<rect data-bar="0"[^>]*width="([\d.]+)"/)[1]);
        const x0 = 22 * 3.6;
        const w = 1080 - 2 * x0;
        expect(bw).toBeCloseTo((w - 2.2 * 3.6 * 29) / 30, 0);
        expect(bw).toBeLessThan(w / 10);
    });
    it('draws the average label with a background halo', () => {
        const svg = (0, spending_period_svg_1.buildSpendingPeriodSvg)(data, ctx);
        expect(svg).toMatch(/<text[^>]*stroke="#0E0F17"[^>]*paint-order="stroke"[^>]*>śr\./);
    });
    it('x ticks follow the slots, including future ones, without drawing a bar for them', () => {
        const early = {
            ...data,
            slotCount: 30,
            buckets: [{ label: '1', amount: 100, isToday: true }],
            slotLabels: Array.from({ length: 30 }, (_, i) => String(i + 1)),
        };
        const svg = (0, spending_period_svg_1.buildSpendingPeriodSvg)(early, ctx);
        expect(svg.match(/<rect data-bar/g)).toHaveLength(1);
        expect(svg).toMatch(/>30<\/text>/);
    });
    it('headline carries the formatted total', () => {
        const svg = (0, spending_period_svg_1.buildSpendingPeriodSvg)(data, ctx);
        expect((0, theme_1.formatAmount)(3735, 'PLN', 'pl-PL')).toMatch(/3\s?735,00\s?zł/);
        expect(svg).toContain((0, theme_1.formatAmount)(3735, 'PLN', 'pl-PL'));
    });
    it('labels the average line in the language of the user', () => {
        const svg = (0, spending_period_svg_1.buildSpendingPeriodSvg)(data, {
            ...ctx,
            lang: 'ru',
            locale: 'ru-RU',
            currency: 'RUB',
        });
        const label = (0, chart_labels_1.chartLabel)('ru', 'avgPerDay', { amount: (0, theme_1.formatAmount)(128.8, 'RUB', 'ru-RU') });
        expect(label).toContain('ср.');
        expect(svg).toContain(label);
    });
    it('draws the approximate footnote only when fxApproximate', () => {
        expect((0, spending_period_svg_1.buildSpendingPeriodSvg)(data, ctx)).not.toContain((0, chart_labels_1.chartLabel)('pl', 'approxNote'));
        expect((0, spending_period_svg_1.buildSpendingPeriodSvg)(data, { ...ctx, fxApproximate: true })).toContain((0, chart_labels_1.chartLabel)('pl', 'approxNote'));
    });
    it('escapes the title', () => {
        const svg = (0, spending_period_svg_1.buildSpendingPeriodSvg)({ ...data, title: 'A <b> & "c"' }, ctx);
        expect(svg).not.toContain('<B>');
        expect(svg).toContain('A &lt;B&gt; &amp; &quot;C&quot;');
    });
    it('truncates long labels without splitting emoji', () => {
        expect((0, theme_1.truncateLabel)('😀 a'.repeat(30))).toBe('a a a a a a a a a a a…');
        expect((0, theme_1.truncateLabel)('😀', 22, 'x')).toBe('x');
        expect((0, theme_1.truncateLabel)('a'.repeat(30))).toBe('a'.repeat(21) + '…');
        expect((0, theme_1.truncateLabel)('short')).toBe('short');
    });
    it('shows only 4-5 x-axis ticks', () => {
        const svg = (0, spending_period_svg_1.buildSpendingPeriodSvg)(data, ctx);
        expect(svg.match(/text-anchor="middle"/g).length).toBeLessThanOrEqual(5);
    });
    it('formatAmount maps the app code br to Brazilian Portuguese', () => {
        const out = (0, theme_1.formatAmount)(1234.5, 'BRL', 'br');
        expect(out).toContain('R$');
        expect(out).toContain('1.234,50');
    });
    it('never passes br raw to Intl', () => {
        expect((0, theme_1.toIntlLocale)('br')).toBe('pt-BR');
    });
});
describe('chart-labels', () => {
    it('has every key in all 11 locales', () => {
        const table = (0, chart_labels_1.chartLabelTable)();
        const locales = ['en', 'de', 'es', 'fr', 'pl', 'ru', 'ua', 'be', 'nl', 'pt', 'br'];
        expect(Object.keys(table).sort()).toEqual([...locales].sort());
        const keys = Object.keys(table.en).sort();
        for (const l of locales) {
            expect(Object.keys(table[l]).sort()).toEqual(keys);
            for (const k of keys)
                expect(table[l][k].length).toBeGreaterThan(0);
        }
    });
    it('falls back to en for unknown languages', () => {
        expect((0, chart_labels_1.chartLabel)('xx', 'avgPerDay', { amount: '1' })).toBe('avg 1/day');
    });
});
describe('days-left plural forms', () => {
    it.each([
        ['pl', 1, 'został 1 dzień'],
        ['pl', 2, 'zostały 2 dni'],
        ['pl', 5, 'zostało 5 dni'],
        ['pl', 22, 'zostały 22 dni'],
        ['ru', 1, 'остался 1 день'],
        ['ru', 2, 'осталось 2 дня'],
        ['ru', 5, 'осталось 5 дней'],
        ['ru', 22, 'осталось 22 дня'],
        ['en', 1, '1 day left'],
        ['en', 2, '2 days left'],
    ])('%s %i', (lang, days, expected) => {
        expect((0, chart_labels_1.chartDaysLeft)(lang, days)).toContain(expected);
    });
    it('every locale has `other` and the categories its language uses', () => {
        const table = (0, chart_labels_1.daysLeftTable)();
        for (const [lang, forms] of Object.entries(table)) {
            expect(forms.other).toBeTruthy();
            expect(forms.one).toBeTruthy();
        }
        for (const l of ['pl', 'ru', 'ua', 'be']) {
            expect(table[l].few).toBeTruthy();
            expect(table[l].many).toBeTruthy();
        }
    });
});
//# sourceMappingURL=spending-period.svg.spec.js.map