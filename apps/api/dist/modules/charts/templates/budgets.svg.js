"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildBudgetsSvg = buildBudgetsSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const DANGER = '#E5486B';
const clamp01 = (n) => (Number.isFinite(n) ? Math.min(Math.max(n, 0), 1) : 0);
function buildBudgetsSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const x0 = theme_1.MARGIN;
    const w = theme_1.W - 2 * theme_1.MARGIN;
    const top = 112 * theme_1.S;
    const pitch = 33 * theme_1.S;
    const barH = 9 * theme_1.S;
    const rows = data.rows.slice(0, 6);
    const onTrack = rows.filter((r) => (Number.isFinite(r.projected) ? r.projected : r.spent) <= r.limit).length;
    let out = (0, theme_1.svgOpen)() + (0, theme_1.header)((0, chart_labels_1.chartLabel)(ctx.lang, 'budgetsTitle'), `${onTrack} / ${rows.length}`);
    out += `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'budgetsOnTrack'))}</text>`;
    rows.forEach((r, i) => {
        const y = top + i * pitch;
        const by = y + 6 * theme_1.S;
        const over = r.spent > r.limit;
        const frac = r.limit > 0 ? clamp01(Math.max(r.spent, 0) / r.limit) : 0;
        const ratio = r.limit > 0 ? clamp01(r.projected / r.limit) : 0;
        const tx = x0 + clamp01(r.elapsedFraction) * w;
        const pxx = x0 + ratio * w;
        out +=
            `<text x="${x0}" y="${y}" font-size="${11 * theme_1.S}" font-weight="500" fill="${theme_1.COLORS.headline}">${(0, theme_1.escapeXml)((0, theme_1.truncateLabel)(r.name, 22, (0, chart_labels_1.chartLabel)(ctx.lang, 'unnamed')))}</text>` +
                `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${9.5 * theme_1.S}" fill="${over ? DANGER : theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)(fmt(r.spent))} / ${(0, theme_1.escapeXml)(fmt(r.limit))}</text>` +
                `<rect data-track="${i}" x="${x0}" y="${by.toFixed(1)}" width="${w}" height="${barH}" rx="${barH / 2}" fill="${theme_1.COLORS.previous}" fill-opacity=".35"/>` +
                `<rect data-fill="${i}" x="${x0}" y="${by.toFixed(1)}" width="${(frac * w).toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="${over ? DANGER : 'url(#lB)'}"/>` +
                `<line data-projection="${i}" x1="${pxx.toFixed(1)}" x2="${pxx.toFixed(1)}" y1="${(by - 2 * theme_1.S).toFixed(1)}" y2="${(by + barH + 2 * theme_1.S).toFixed(1)}" stroke="${theme_1.COLORS.chip}" stroke-width="${1.6 * theme_1.S}" stroke-dasharray="${2 * theme_1.S} ${1.5 * theme_1.S}"/>` +
                `<line data-today="${i}" x1="${tx.toFixed(1)}" x2="${tx.toFixed(1)}" y1="${(by - 3 * theme_1.S).toFixed(1)}" y2="${(by + barH + 3 * theme_1.S).toFixed(1)}" stroke="#FFFFFF" stroke-width="${1.8 * theme_1.S}" stroke-linecap="round"/>`;
    });
    const ly = top + Math.max(rows.length, 1) * pitch + 4 * theme_1.S;
    const sw = 14 * theme_1.S;
    const fx = x0 + 80 * theme_1.S;
    out +=
        `<line data-legend="today" x1="${x0}" x2="${x0 + sw}" y1="${ly - 3 * theme_1.S}" y2="${ly - 3 * theme_1.S}" stroke="#FFFFFF" stroke-width="${1.8 * theme_1.S}" stroke-linecap="round"/>` +
            `<text x="${x0 + sw + 4 * theme_1.S}" y="${ly}" font-size="${8.5 * theme_1.S}" fill="${theme_1.COLORS.axis}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'today'))}</text>` +
            `<line data-legend="forecast" x1="${fx}" x2="${fx + sw}" y1="${ly - 3 * theme_1.S}" y2="${ly - 3 * theme_1.S}" stroke="${theme_1.COLORS.chip}" stroke-width="${1.6 * theme_1.S}" stroke-dasharray="${2 * theme_1.S} ${1.5 * theme_1.S}"/>` +
            `<text x="${fx + sw + 4 * theme_1.S}" y="${ly}" font-size="${8.5 * theme_1.S}" fill="${theme_1.COLORS.axis}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'forecast'))}</text>`;
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=budgets.svg.js.map