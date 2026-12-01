"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signedAmount = signedAmount;
exports.buildIncomeVsExpenseSvg = buildIncomeVsExpenseSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const MINUS = '−';
const nn = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
function signedAmount(n, f) {
    return n > 0 ? `+${f(n)}` : n < 0 ? `${MINUS}${f(Math.abs(n))}` : f(0);
}
function buildIncomeVsExpenseSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const tag = ctx.locale.includes('-') ? ctx.locale : (0, theme_1.toIntlLocale)(ctx.locale);
    const compact = new Intl.NumberFormat(tag, { notation: 'compact', maximumFractionDigits: 1 });
    const signed = signedAmount;
    const months = data.months.slice(-6);
    const n = Math.max(1, months.length);
    const x0 = theme_1.MARGIN;
    const w = theme_1.W - 2 * theme_1.MARGIN;
    const base = 275 * theme_1.S;
    const h = 150 * theme_1.S;
    const gw = w / n;
    const barW = Math.min(gw * 0.3, 20 * theme_1.S);
    const max = Math.max(1, ...months.flatMap((m) => [nn(m.income), nn(m.expense)]));
    let out = (0, theme_1.svgOpen)() +
        (0, theme_1.header)((0, chart_labels_1.chartLabel)(ctx.lang, 'incomeVsExpenseTitle'), signed(data.net, fmt)) +
        `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${data.net < 0 ? theme_1.COLORS.negative : theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartNetPeriod)(ctx.lang, data.net >= 0, months.length))}</text>`;
    out += `<line x1="${x0}" y1="${base}" x2="${x0 + w}" y2="${base}" stroke="${theme_1.COLORS.previous}" stroke-width="${theme_1.S * 0.6}"/>`;
    months.forEach((m, i) => {
        const cx = x0 + gw * i + gw / 2;
        const ih = (nn(m.income) / max) * h;
        const eh = (nn(m.expense) / max) * h;
        out +=
            `<rect data-income="${i}" x="${(cx - barW - theme_1.S).toFixed(1)}" y="${(base - ih).toFixed(1)}" width="${barW.toFixed(1)}" height="${ih.toFixed(1)}" rx="${(theme_1.S * 2).toFixed(1)}" fill="${theme_1.COLORS.income}"/>` +
                `<rect data-expense="${i}" x="${(cx + theme_1.S).toFixed(1)}" y="${(base - eh).toFixed(1)}" width="${barW.toFixed(1)}" height="${eh.toFixed(1)}" rx="${(theme_1.S * 2).toFixed(1)}" fill="url(#gB)"/>` +
                `<text x="${cx.toFixed(1)}" y="${base + 14 * theme_1.S}" text-anchor="middle" font-size="${9 * theme_1.S}" fill="${theme_1.COLORS.axis}">${(0, theme_1.escapeXml)(m.label)}</text>` +
                `<text data-net="${i}" x="${cx.toFixed(1)}" y="${base + 27 * theme_1.S}" text-anchor="middle" font-size="${8.5 * theme_1.S}" font-weight="700" fill="${m.net < 0 ? theme_1.COLORS.negative : theme_1.COLORS.headline}">${(0, theme_1.escapeXml)(signed(m.net, (v) => compact.format(v)))}</text>`;
    });
    const ly = base + 44 * theme_1.S;
    out +=
        `<rect x="${x0}" y="${ly - 7 * theme_1.S}" width="${8 * theme_1.S}" height="${8 * theme_1.S}" rx="${2 * theme_1.S}" fill="${theme_1.COLORS.income}"/>` +
            `<text x="${x0 + 12 * theme_1.S}" y="${ly}" font-size="${9 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'incomeWord'))}</text>` +
            `<rect x="${x0 + 80 * theme_1.S}" y="${ly - 7 * theme_1.S}" width="${8 * theme_1.S}" height="${8 * theme_1.S}" rx="${2 * theme_1.S}" fill="url(#gB)"/>` +
            `<text x="${x0 + 92 * theme_1.S}" y="${ly}" font-size="${9 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'expenseWord'))}</text>`;
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=income-vs-expense.svg.js.map