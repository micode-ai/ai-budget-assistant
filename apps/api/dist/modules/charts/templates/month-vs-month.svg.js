"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildMonthVsMonthSvg = buildMonthVsMonthSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const nn = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
function buildMonthVsMonthSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const x0 = theme_1.MARGIN;
    const w = theme_1.W - 2 * theme_1.MARGIN;
    const y0 = 120 * theme_1.S;
    const h = 180 * theme_1.S;
    const cur = data.currentCumulative.map(nn);
    const prev = data.previousCumulative.map(nn);
    const days = Math.max(30, prev.length, cur.length, data.dayOfMonth, 2);
    const max = Math.max(1, ...cur, ...prev) * 1.05;
    const px = (i) => x0 + (i / (days - 1)) * w;
    const py = (v) => y0 + h - (v / max) * h;
    const pts = (s) => s.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`);
    const path = (s) => (s.length ? 'M' + pts(s).join(' L') : '');
    const title = `${data.currentLabel} ${(0, chart_labels_1.chartLabel)(ctx.lang, 'vs')} ${data.previousLabel}`;
    let out = (0, theme_1.svgOpen)() + (0, theme_1.header)(title, fmt(data.currentTotal));
    out += `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'previousToDay', {
        label: data.previousLabel,
        day: String(data.dayOfMonth),
        amount: fmt(data.previousToSameDay),
    }))}</text>`;
    out += '<g filter="url(#glow)">';
    if (cur.length) {
        out += `<path d="${path(cur)} L${px(cur.length - 1).toFixed(1)},${y0 + h} L${x0},${y0 + h} Z" fill="url(#gB)" fill-opacity=".12"/>`;
    }
    out += `<path data-series="previous" d="${path(prev)}" fill="none" stroke="${theme_1.COLORS.previous}" stroke-width="${1.6 * theme_1.S}" stroke-dasharray="${3 * theme_1.S} ${4 * theme_1.S}" stroke-linecap="round"/>`;
    out += `<path data-series="current" d="${path(cur)}" fill="none" stroke="url(#lB)" stroke-width="${2.8 * theme_1.S}" stroke-linejoin="round" stroke-linecap="round"/>`;
    out += '</g>';
    if (cur.length) {
        const i = Math.min(Math.max(data.dayOfMonth - 1, 0), cur.length - 1);
        out += `<circle data-end-dot="1" cx="${px(i).toFixed(1)}" cy="${py(cur[i]).toFixed(1)}" r="${4 * theme_1.S}" fill="#E5486B" stroke="#FFFFFF" stroke-width="${1.5 * theme_1.S}"/>`;
    }
    for (const d of [1, 10, 20, days]) {
        out += `<text x="${px(d - 1).toFixed(1)}" y="${y0 + h + 12 * theme_1.S}" text-anchor="middle" font-size="${8.5 * theme_1.S}" fill="${theme_1.COLORS.axis}">${d}</text>`;
    }
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=month-vs-month.svg.js.map