"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSafeToSpendSvg = buildSafeToSpendSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const nn = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
function buildSafeToSpendSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const x0 = theme_1.MARGIN;
    const w = theme_1.W - 2 * theme_1.MARGIN;
    const y0 = 135 * theme_1.S;
    const h = 150 * theme_1.S;
    const gap = 8 * theme_1.S;
    const bw = (w - gap * 3) / 4;
    const afterObl = Math.max(data.wallet - data.obligations, 0);
    const bars = [
        {
            key: 'wallet',
            label: 'wallet',
            lo: 0,
            hi: nn(data.wallet),
            value: data.wallet,
            fill: theme_1.COLORS.previous,
        },
        {
            key: 'obligations',
            label: 'obligations',
            lo: afterObl,
            hi: nn(data.wallet),
            value: -data.obligations,
            fill: '#E5486B',
        },
        {
            key: 'income',
            label: 'expectedIncome',
            lo: afterObl,
            hi: afterObl + nn(data.expectedIncome),
            value: data.expectedIncome,
            fill: '#FFB36B',
        },
        {
            key: 'spendable',
            label: 'spendable',
            lo: 0,
            hi: nn(data.spendable),
            value: data.spendable,
            fill: 'url(#gB)',
        },
    ];
    const max = Math.max(1, ...bars.map((b) => b.hi)) * 1.1;
    let out = (0, theme_1.svgOpen)() + (0, theme_1.header)((0, chart_labels_1.chartLabel)(ctx.lang, 'safeTitle'), fmt(data.perDay));
    out += `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.chip}" font-weight="700">${(0, theme_1.escapeXml)((0, chart_labels_1.chartDaysLeft)(ctx.lang, data.daysLeft))}</text>`;
    bars.forEach((b, i) => {
        const x = x0 + i * (bw + gap);
        const top = y0 + h - (b.hi / max) * h;
        const bh = Math.max(((b.hi - b.lo) / max) * h, b.hi > b.lo ? 1 : 0);
        out +=
            `<rect data-bar="${b.key}" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${3 * theme_1.S}" fill="${b.fill}"/>` +
                `<text x="${(x + bw / 2).toFixed(1)}" y="${(top - 5 * theme_1.S).toFixed(1)}" text-anchor="middle" font-size="${8.5 * theme_1.S}" font-weight="700" fill="${theme_1.COLORS.headline}">${(0, theme_1.escapeXml)(fmt(b.value))}</text>` +
                `<text x="${(x + bw / 2).toFixed(1)}" y="${y0 + h + 13 * theme_1.S}" text-anchor="middle" font-size="${7 * theme_1.S}" fill="${theme_1.COLORS.axis}">${(0, theme_1.escapeXml)((0, theme_1.truncateLabel)((0, chart_labels_1.chartLabel)(ctx.lang, b.label), 20))}</text>`;
    });
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=safe-to-spend.svg.js.map