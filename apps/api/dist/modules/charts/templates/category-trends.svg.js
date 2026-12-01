"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildCategoryTrendsSvg = buildCategoryTrendsSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const MINUS = '−';
const nn = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
function buildCategoryTrendsSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const x0 = theme_1.MARGIN;
    const w = theme_1.W - 2 * theme_1.MARGIN;
    const inset = 12 * theme_1.S;
    const sparkX0 = x0 + inset;
    const sparkW = 156 * theme_1.S;
    const sparkH = 13 * theme_1.S;
    const top = 134 * theme_1.S;
    const pitch = 33 * theme_1.S;
    const rows = data.rows.slice(0, 6);
    const n = Math.min(data.monthLabels.length, ...rows.map((r) => r.points.length));
    const stepX = n > 1 ? sparkW / (n - 1) : 0;
    let out = (0, theme_1.svgOpen)() +
        (0, theme_1.header)((0, chart_labels_1.chartLabel)(ctx.lang, 'trendsTitle'), fmt(data.total)) +
        `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'trendsSub', { month: data.monthLabel }))}</text>`;
    data.monthLabels.slice(-n).forEach((l, i) => {
        out += `<text x="${(sparkX0 + i * stepX).toFixed(1)}" y="${116 * theme_1.S}" text-anchor="middle" font-size="${8 * theme_1.S}" fill="${theme_1.COLORS.axis}">${(0, theme_1.escapeXml)(l)}</text>`;
    });
    rows.forEach((r, i) => {
        const y = top + i * pitch;
        const pts = r.points.slice(-n).map(nn);
        const min = Math.min(...pts);
        const max = Math.max(1, ...pts);
        const range = Math.max(max - min, 0.2 * max, 1);
        const coords = pts.map((v, k) => {
            const px = sparkX0 + k * stepX;
            const py = y + 5 * theme_1.S + sparkH - ((v - min) / range) * sparkH;
            return [px, py];
        });
        const last = coords[coords.length - 1];
        out +=
            `<text x="${x0}" y="${y}" font-size="${11 * theme_1.S}" font-weight="500" fill="${theme_1.COLORS.headline}">${(0, theme_1.escapeXml)((0, theme_1.truncateLabel)(r.name, 22, (0, chart_labels_1.chartLabel)(ctx.lang, 'unnamed')))}</text>` +
                `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)(fmt(r.latest))}</text>` +
                `<line x1="${sparkX0}" y1="${(y + 5 * theme_1.S + sparkH).toFixed(1)}" x2="${sparkX0 + sparkW}" y2="${(y + 5 * theme_1.S + sparkH).toFixed(1)}" stroke="${theme_1.COLORS.previous}" stroke-opacity=".4" stroke-width="${0.6 * theme_1.S}"/>` +
                `<polyline data-spark="${i}" points="${coords.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ')}" fill="none" stroke="${theme_1.COLORS.chip}" stroke-width="${1.6 * theme_1.S}" stroke-linejoin="round" stroke-linecap="round"/>` +
                (last
                    ?
                        `<circle data-partial="1" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="${2.2 * theme_1.S}" fill="#0E0F17" stroke="${theme_1.COLORS.headline}" stroke-width="${1.2 * theme_1.S}"/>`
                    : '');
        if (r.changePct !== null) {
            const c = r.changePct;
            const label = c > 0 ? `+${c}%` : c < 0 ? `${MINUS}${Math.abs(c)}%` : '0%';
            const color = c > 0 ? theme_1.COLORS.negative : c < 0 ? theme_1.COLORS.income : theme_1.COLORS.secondary;
            out += `<text data-change="${i}" x="${x0 + w}" y="${(y + 5 * theme_1.S + sparkH).toFixed(1)}" text-anchor="end" font-size="${10 * theme_1.S}" font-weight="700" fill="${color}">${label}</text>`;
        }
    });
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=category-trends.svg.js.map