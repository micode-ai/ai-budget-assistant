"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSpendingPeriodSvg = buildSpendingPeriodSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
function tickIndices(n) {
    if (n <= 5)
        return Array.from({ length: n }, (_, i) => i);
    const count = n >= 20 ? 5 : 4;
    const set = new Set();
    for (let k = 0; k < count; k++)
        set.add(Math.round((k * (n - 1)) / (count - 1)));
    return [...set];
}
function buildSpendingPeriodSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const n = data.buckets.length;
    const slots = Math.max(data.slotCount || 0, n, 1);
    const x0 = theme_1.MARGIN;
    const w = theme_1.W - 2 * theme_1.MARGIN;
    const y0 = 130 * theme_1.S;
    const h = 170 * theme_1.S;
    const gap = 2.2 * theme_1.S;
    const bw = (w - gap * (slots - 1)) / slots;
    const max = Math.max(1, ...data.buckets.map((b) => b.amount), data.average) * 1.08;
    let out = (0, theme_1.svgOpen)() + (0, theme_1.header)(data.title, fmt(data.total));
    if (data.changePct !== null) {
        const pct = Math.round(Math.abs(data.changePct));
        const arrow = data.changePct > 0 ? '▲' : data.changePct < 0 ? '▼' : '';
        out +=
            `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" font-weight="700" fill="${theme_1.COLORS.chip}">` +
                `${arrow ? arrow + ' ' : ''}${pct}% ${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'vsPrevious'))}</text>`;
    }
    data.buckets.forEach((b, i) => {
        const bh = Math.max((b.amount / max) * h, b.amount > 0 ? 1 : 0);
        const x = x0 + i * (bw + gap);
        const fill = b.isToday ? '#FFFFFF' : 'url(#gB)';
        out += `<rect data-bar="${i}" x="${x.toFixed(1)}" y="${(y0 + h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${3 * theme_1.S}" fill="${fill}"/>`;
    });
    const ay = y0 + h - (data.average / max) * h;
    const avgKey = data.bucket === 'week' ? 'avgPerWeek' : 'avgPerDay';
    out +=
        `<line x1="${x0}" x2="${x0 + w}" y1="${ay.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="${theme_1.COLORS.axis}" stroke-width="${1.2 * theme_1.S}" stroke-dasharray="${4 * theme_1.S} ${4 * theme_1.S}"/>` +
            `<text x="${x0 + w}" y="${(ay - 4 * theme_1.S).toFixed(1)}" text-anchor="end" font-size="${8.5 * theme_1.S}" fill="${theme_1.COLORS.axis}" stroke="#0E0F17" stroke-width="${3 * theme_1.S}" paint-order="stroke" stroke-linejoin="round">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, avgKey, { amount: fmt(data.average) }))}</text>`;
    for (const i of tickIndices(slots)) {
        const label = data.slotLabels?.[i] ?? data.buckets[i]?.label;
        if (label === undefined)
            continue;
        const x = x0 + i * (bw + gap) + bw / 2;
        out += `<text x="${x.toFixed(1)}" y="${y0 + h + 12 * theme_1.S}" text-anchor="middle" font-size="${8.5 * theme_1.S}" fill="${theme_1.COLORS.axis}">${(0, theme_1.escapeXml)(label)}</text>`;
    }
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=spending-period.svg.js.map