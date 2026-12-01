"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSpendingCalendarSvg = buildSpendingCalendarSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const LOW = [0xff, 0xb3, 0x6b];
const HIGH = [0xe5, 0x48, 0x6b];
function blend(t) {
    const c = LOW.map((lo, i) => Math.round(lo + (HIGH[i] - lo) * t));
    return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
function buildSpendingCalendarSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const tag = ctx.locale.includes('-') ? ctx.locale : (0, theme_1.toIntlLocale)(ctx.locale);
    const weekday = data.topWeekdayName;
    const headline = weekday.charAt(0).toLocaleUpperCase(tag) + weekday.slice(1);
    const x0 = theme_1.MARGIN;
    const colW = (theme_1.W - 2 * theme_1.MARGIN) / 7;
    const cellW = colW - 3 * theme_1.S;
    const cellH = 26 * theme_1.S;
    const pitch = 30 * theme_1.S;
    const top = 130 * theme_1.S;
    const max = Math.max(1, ...data.weeks.flat().map((c) => (c && c.amount !== null ? c.amount : 0)));
    let out = (0, theme_1.svgOpen)() +
        (0, theme_1.header)(data.title, headline) +
        `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'calendarSub', { amount: fmt(data.topDayAmount) }))}</text>`;
    data.weekdayLabels.forEach((l, d) => {
        out += `<text x="${(x0 + colW * d + colW / 2 - 1.5 * theme_1.S).toFixed(1)}" y="${122 * theme_1.S}" text-anchor="middle" font-size="${8.5 * theme_1.S}" fill="${theme_1.COLORS.axis}">${(0, theme_1.escapeXml)(l)}</text>`;
    });
    data.weeks.slice(0, 6).forEach((week, r) => {
        week.slice(0, 7).forEach((cell, d) => {
            if (!cell)
                return;
            const x = x0 + colW * d;
            const y = top + pitch * r;
            const geom = `x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}" rx="${(4 * theme_1.S).toFixed(1)}"`;
            const cx = (x + cellW / 2).toFixed(1);
            const ty = (y + cellH / 2 + 3 * theme_1.S).toFixed(1);
            if (cell.amount === null) {
                out +=
                    `<rect data-day="${cell.day}" data-future="1" ${geom} fill="none" stroke="${theme_1.COLORS.previous}" stroke-width="${0.8 * theme_1.S}" stroke-opacity=".55"/>` +
                        `<text x="${cx}" y="${ty}" text-anchor="middle" font-size="${8.5 * theme_1.S}" fill="${theme_1.COLORS.axis}" fill-opacity=".6">${cell.day}</text>`;
                return;
            }
            const t = cell.amount > 0 ? Math.min(1, cell.amount / max) : 0;
            if (cell.amount <= 0) {
                out +=
                    `<rect data-day="${cell.day}" data-level="0" ${geom} fill="${theme_1.COLORS.previous}" fill-opacity=".3"/>` +
                        `<text x="${cx}" y="${ty}" text-anchor="middle" font-size="${8.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${cell.day}</text>`;
                return;
            }
            const opacity = 0.35 + 0.65 * Math.sqrt(t);
            out +=
                `<rect data-day="${cell.day}" data-level="${Number(t.toFixed(2))}" ${geom} fill="${blend(t)}" fill-opacity="${opacity.toFixed(2)}"/>` +
                    `<text x="${cx}" y="${ty}" text-anchor="middle" font-size="${8.5 * theme_1.S}" font-weight="700" fill="${theme_1.COLORS.headline}">${cell.day}</text>`;
        });
    });
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=spending-calendar.svg.js.map