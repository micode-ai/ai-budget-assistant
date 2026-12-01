"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildUpcomingChargesSvg = buildUpcomingChargesSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const MAX_ROWS = 7;
function buildUpcomingChargesSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const x0 = theme_1.MARGIN;
    const xr = theme_1.W - theme_1.MARGIN;
    const top = 128 * theme_1.S;
    const pitch = 28 * theme_1.S;
    const rows = data.rows.slice(0, MAX_ROWS);
    const more = data.moreCount + (data.rows.length - rows.length);
    let out = (0, theme_1.svgOpen)() +
        (0, theme_1.header)((0, chart_labels_1.chartLabel)(ctx.lang, 'upcomingTitle'), fmt(data.total)) +
        `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'upcomingSub'))}</text>`;
    rows.forEach((r, i) => {
        const y = top + i * pitch;
        out +=
            `<g data-charge="${i}">` +
                `<line x1="${x0 + 2 * theme_1.S}" y1="${(y - 12 * theme_1.S).toFixed(1)}" x2="${x0 + 2 * theme_1.S}" y2="${(y + 14 * theme_1.S).toFixed(1)}" stroke="${theme_1.COLORS.previous}" stroke-opacity=".5" stroke-width="${0.6 * theme_1.S}"/>` +
                `<circle cx="${x0 + 2 * theme_1.S}" cy="${(y - 3.5 * theme_1.S).toFixed(1)}" r="${2.4 * theme_1.S}" fill="${theme_1.COLORS.chip}"/>` +
                `<text x="${x0 + 10 * theme_1.S}" y="${y}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)(r.dateLabel)}</text>` +
                `<text x="${x0 + 58 * theme_1.S}" y="${y}" font-size="${11 * theme_1.S}" font-weight="500" fill="${theme_1.COLORS.headline}">${(0, theme_1.escapeXml)((0, theme_1.truncateLabel)(r.name, 18, (0, chart_labels_1.chartLabel)(ctx.lang, 'unnamedMerchant')))}</text>` +
                `<text x="${xr}" y="${y}" text-anchor="end" font-size="${10.5 * theme_1.S}" font-weight="700" fill="${theme_1.COLORS.chip}">${(0, theme_1.escapeXml)(fmt(r.amount))}</text>` +
                `</g>`;
    });
    if (more > 0) {
        out += `<text data-more="1" x="${x0 + 10 * theme_1.S}" y="${top + rows.length * pitch}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.axis}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'moreRows', { n: String(more) }))}</text>`;
    }
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=upcoming-charges.svg.js.map