"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COLORS = exports.MARGIN = exports.S = exports.H = exports.W = exports.toIntlLocale = void 0;
exports.escapeXml = escapeXml;
exports.truncateLabel = truncateLabel;
exports.formatAmount = formatAmount;
exports.defs = defs;
exports.svgOpen = svgOpen;
exports.header = header;
exports.footer = footer;
exports.rankedRows = rankedRows;
const chart_labels_1 = require("../chart-labels");
const app_locale_1 = require("../../../common/utils/app-locale");
Object.defineProperty(exports, "toIntlLocale", { enumerable: true, get: function () { return app_locale_1.toIntlLocale; } });
exports.W = 1080;
exports.H = 1350;
exports.S = 3.6;
exports.MARGIN = 22 * exports.S;
exports.COLORS = {
    title: '#9AA0B4',
    secondary: '#9AA0B4',
    axis: '#6B7190',
    chip: '#FF9A6B',
    headline: '#FFFFFF',
    previous: '#4A4F66',
    brandDot: '#E37F2B',
    negative: '#FF6B6B',
    income: '#4FD1A5',
};
function escapeXml(s) {
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}
const NON_RENDERABLE = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}]/gu;
function truncateLabel(s, max = 22, fallback = '') {
    const clean = s.replace(NON_RENDERABLE, '').replace(/\s+/g, ' ').trim();
    if (!clean)
        return fallback;
    const chars = Array.from(clean);
    return chars.length <= max ? clean : chars.slice(0, max - 1).join('') + '…';
}
function formatAmount(amount, currency, locale) {
    const tag = locale.includes('-') ? locale : (0, app_locale_1.toIntlLocale)(locale);
    return new Intl.NumberFormat(tag, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount);
}
function defs() {
    return ('<defs>' +
        '<linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB36B"/><stop offset="1" stop-color="#E5486B"/></linearGradient>' +
        '<linearGradient id="lB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFB36B"/><stop offset="1" stop-color="#E5486B"/></linearGradient>' +
        '<radialGradient id="bgB" cx=".85" cy="0" r="1"><stop offset="0" stop-color="#2A1E3F"/><stop offset="1" stop-color="#0E0F17"/></radialGradient>' +
        `<filter id="glow"><feGaussianBlur stdDeviation="${3 * exports.S}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
        '</defs>');
}
function svgOpen() {
    return (`<svg xmlns="http://www.w3.org/2000/svg" width="${exports.W}" height="${exports.H}" viewBox="0 0 ${exports.W} ${exports.H}" font-family="Inter">` +
        defs() +
        `<rect width="${exports.W}" height="${exports.H}" fill="url(#bgB)"/>`);
}
function header(title, headline) {
    return (`<text x="${exports.MARGIN}" y="${38 * exports.S}" font-size="${11 * exports.S}" fill="${exports.COLORS.title}" font-weight="500" letter-spacing="${exports.S}">${escapeXml(title.toUpperCase())}</text>` +
        `<text x="${exports.MARGIN}" y="${74 * exports.S}" font-size="${32 * exports.S}" font-weight="700" fill="${exports.COLORS.headline}" letter-spacing="${-0.5 * exports.S}">${escapeXml(headline)}</text>`);
}
function footer(lang, fxApproximate) {
    const y = exports.H - 16.5 * exports.S;
    let out = '';
    if (fxApproximate) {
        out += `<text x="${exports.MARGIN}" y="${exports.H - 38 * exports.S}" font-size="${8.5 * exports.S}" fill="${exports.COLORS.axis}">${escapeXml((0, chart_labels_1.chartLabel)(lang, 'approxNote'))}</text>`;
    }
    out +=
        `<circle cx="${exports.MARGIN + 6 * exports.S}" cy="${exports.H - 20 * exports.S}" r="${6 * exports.S}" fill="${exports.COLORS.brandDot}"/>` +
            `<text x="${exports.MARGIN + 17 * exports.S}" y="${y}" font-size="${9.5 * exports.S}" font-weight="700" fill="${exports.COLORS.axis}">${escapeXml((0, chart_labels_1.chartLabel)(lang, 'appName'))}</text>` +
            `<text x="${exports.W - exports.MARGIN}" y="${y}" text-anchor="end" font-size="${9 * exports.S}" fill="${exports.COLORS.axis}">ai-budget.pl</text>`;
    return out;
}
function rankedRows(rows, ctx, unnamedLabel, opts = {}) {
    const fmt = (n) => formatAmount(n, ctx.currency, ctx.locale);
    const x0 = exports.MARGIN;
    const w = exports.W - 2 * exports.MARGIN;
    const top = opts.top ?? 112 * exports.S;
    const pitch = opts.pitch ?? 33 * exports.S;
    const barH = 7 * exports.S;
    const list = rows.slice(0, 7);
    const max = Math.max(1, ...list.map((r) => r.amount));
    let out = '';
    list.forEach((r, i) => {
        const y = top + i * pitch;
        const bw = Math.max(0, Math.min(r.amount, max) / max) * w;
        out +=
            `<text x="${x0}" y="${y}" font-size="${11 * exports.S}" font-weight="500" fill="${exports.COLORS.headline}">${escapeXml(truncateLabel(r.name, 22, unnamedLabel))}</text>` +
                `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${10.5 * exports.S}" fill="${exports.COLORS.secondary}">` +
                `${escapeXml(fmt(r.amount))}  <tspan font-weight="700" fill="${exports.COLORS.chip}">${Math.round(r.pct)}%</tspan></text>` +
                `<rect x="${x0}" y="${(y + 6 * exports.S).toFixed(1)}" width="${w}" height="${barH}" rx="${barH / 2}" fill="${exports.COLORS.previous}" fill-opacity=".35"/>` +
                `<rect data-bar="${i}" x="${x0}" y="${(y + 6 * exports.S).toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="url(#lB)"/>`;
    });
    return out;
}
//# sourceMappingURL=theme.js.map