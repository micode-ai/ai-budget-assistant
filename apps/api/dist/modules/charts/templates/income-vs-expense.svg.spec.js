"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const income_vs_expense_svg_1 = require("./income-vs-expense.svg");
const ctx = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const months = [
    { label: 'cze', income: 9000, expense: 6000, net: 3000 },
    { label: 'lip', income: 9000, expense: 9500, net: -500 },
    { label: 'sie', income: 0, expense: 0, net: 0 },
    { label: 'wrz', income: 8200, expense: 7000, net: 1200 },
    { label: 'paź', income: 8200, expense: 8700, net: -500 },
    { label: 'lis', income: 4100, expense: 2000, net: 2100 },
];
const data = { kind: 'income_vs_expense', months, net: 5300 };
describe('buildIncomeVsExpenseSvg', () => {
    it('draws an income and an expense bar per month, in order, with month labels', () => {
        const svg = (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(data, ctx);
        for (let i = 0; i < 6; i++) {
            expect(svg).toContain(`data-income="${i}"`);
            expect(svg).toContain(`data-expense="${i}"`);
        }
        expect(svg).not.toContain('data-income="6"');
        const idx = months.map((m) => svg.indexOf(`>${m.label}<`));
        expect(idx.every((i) => i >= 0)).toBe(true);
        expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    });
    it('scales bar heights to the largest value', () => {
        const svg = (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(data, ctx);
        const h = (kind, i) => Number(new RegExp(`data-${kind}="${i}"[^>]*height="([0-9.]+)"`).exec(svg)[1]);
        expect(h('income', 0)).toBeCloseTo(h('income', 1), 1);
        expect(h('expense', 1)).toBeGreaterThan(h('income', 1));
        expect(h('expense', 0) / h('income', 0)).toBeCloseTo(6000 / 9000, 1);
        expect(h('income', 2)).toBe(0);
    });
    it('shows the signed 6-month net as the headline with the saved line', () => {
        const svg = (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(data, ctx);
        expect(svg).toMatch(/\+5\s?300,00\s?zł/);
        expect(svg).toContain('zaoszczędzono przez 6 miesięcy');
        expect(svg).not.toContain('wydano więcej');
    });
    it('a negative total is signed with a minus, in the danger colour, and says overspent', () => {
        const svg = (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)({ ...data, net: -1500, months: months.map((m) => ({ ...m, net: -250, income: 0, expense: 250 })) }, ctx);
        expect(svg).toMatch(/−1\s?500,00\s?zł/);
        expect(svg).toContain('wydano więcej przez 6 miesięcy');
        expect(svg).toContain(`fill="${theme_1.COLORS.negative}"`);
    });
    it('colours only negative per-month nets with the danger colour; signs them', () => {
        const svg = (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(data, ctx);
        const nets = [...svg.matchAll(/<text data-net="(\d)"[^>]*fill="([^"]+)"[^>]*>([^<]*)</g)];
        expect(nets).toHaveLength(6);
        expect(nets[0][2]).not.toBe(theme_1.COLORS.negative);
        expect(nets[0][3]).toMatch(/^\+/);
        expect(nets[1][2]).toBe(theme_1.COLORS.negative);
        expect(nets[1][3]).toMatch(/^−/);
        expect(nets[2][3]).not.toMatch(/^[+−]/);
    });
    it('draws fewer than six months when the history is short', () => {
        const svg = (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)({ ...data, months: months.slice(4), net: 1600 }, ctx);
        expect(svg).toContain('data-income="1"');
        expect(svg).not.toContain('data-income="2"');
    });
    it('flags approximate figures in the footer', () => {
        expect((0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(data, { ...ctx, fxApproximate: true })).toContain('≈');
    });
    it('has an income / expense legend', () => {
        const svg = (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(data, ctx);
        expect(svg).toContain('>Przychody<');
        expect(svg).toContain('>Wydatki<');
    });
    it('the sub line counts the drawn months with the locale plural form', () => {
        const at = (k, l = ctx) => (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)({ ...data, months: months.slice(0, k) }, l);
        expect(at(1)).toContain('zaoszczędzono przez 1 miesiąc<');
        expect(at(2)).toContain('zaoszczędzono przez 2 miesiące<');
        expect(at(5)).toContain('zaoszczędzono przez 5 miesięcy<');
        const ru = { ...ctx, lang: 'ru', locale: 'ru' };
        expect(at(1, ru)).toContain('сэкономлено за 1 месяц<');
        expect(at(3, ru)).toContain('сэкономлено за 3 месяца<');
        expect(at(6, ru)).toContain('сэкономлено за 6 месяцев<');
        const en = { ...ctx, lang: 'en', locale: 'en-US' };
        expect(at(1, en)).toContain('saved over 1 month<');
        expect(at(4, en)).toContain('saved over 4 months<');
    });
    it('compact month nets follow the locale (en 1.8K, ru 1,8 тыс.)', () => {
        const d = {
            kind: 'income_vs_expense',
            months: [{ label: 'x', income: 3000, expense: 1200, net: 1800 }],
            net: 1800,
        };
        expect((0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(d, { ...ctx, lang: 'en', locale: 'en-US' })).toContain('>+1.8K<');
        const ru = (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(d, { ...ctx, lang: 'ru', locale: 'ru' });
        expect(ru).toMatch(/>\+1,8\s(тыс\.)</);
    });
    it('has the net-period forms in every locale for both tables', () => {
        const locales = Object.keys((0, chart_labels_1.chartLabelTable)()).sort();
        const t = (0, chart_labels_1.netPeriodTables)();
        for (const table of [t.saved, t.overspent]) {
            expect(Object.keys(table).sort()).toEqual(locales);
            for (const l of locales) {
                for (const form of Object.values(table[l]))
                    expect(form).toContain('{{n}}');
            }
        }
    });
});
//# sourceMappingURL=income-vs-expense.svg.spec.js.map