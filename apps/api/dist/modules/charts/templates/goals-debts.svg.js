"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildGoalsDebtsSvg = buildGoalsDebtsSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
const MAX_GOALS = 4;
const MAX_DEBT_ROWS = 3;
function buildGoalsDebtsSvg(data, ctx) {
    const whole = (n) => (0, theme_1.formatAmount)(Math.round(n), ctx.currency, ctx.locale).replace(/[.,]00(?=\D*$)/, '');
    const x0 = theme_1.MARGIN;
    const w = theme_1.W - 2 * theme_1.MARGIN;
    const goals = data.goals.slice(0, MAX_GOALS);
    const debts = data.debts;
    const sectionLabel = (text, y) => `<text x="${x0}" y="${y}" font-size="${9.5 * theme_1.S}" font-weight="500" letter-spacing="${theme_1.S}" fill="${theme_1.COLORS.title}">${(0, theme_1.escapeXml)(text.toUpperCase())}</text>`;
    let out = (0, theme_1.svgOpen)() + (0, theme_1.header)((0, chart_labels_1.chartLabel)(ctx.lang, 'goalsDebtsTitle'), '');
    let y = 62 * theme_1.S;
    if (goals.length > 0) {
        out += sectionLabel((0, chart_labels_1.chartLabel)(ctx.lang, 'goalsBlock'), y);
        y += 22 * theme_1.S;
        const barH = 7 * theme_1.S;
        goals.forEach((g, i) => {
            const pct = Math.max(0, Math.min(100, Math.round(Number.isFinite(g.pct) ? g.pct : 0)));
            const fill = (pct / 100) * w;
            out +=
                `<text x="${x0}" y="${y}" font-size="${11 * theme_1.S}" font-weight="500" fill="${theme_1.COLORS.headline}">${(0, theme_1.escapeXml)((0, theme_1.truncateLabel)(g.name, 16, (0, chart_labels_1.chartLabel)(ctx.lang, 'unnamedMerchant')))}</text>` +
                    `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${9.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)(whole(g.current))} / ${(0, theme_1.escapeXml)(whole(g.target))}  <tspan font-weight="700" fill="${theme_1.COLORS.chip}">${pct}%</tspan></text>` +
                    `<rect data-goal-track="${i}" x="${x0}" y="${(y + 6 * theme_1.S).toFixed(1)}" width="${w}" height="${barH}" rx="${barH / 2}" fill="${theme_1.COLORS.previous}" fill-opacity=".35"/>` +
                    `<rect data-goal="${i}" data-goal-fill="${i}" x="${x0}" y="${(y + 6 * theme_1.S).toFixed(1)}" width="${fill.toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="url(#lB)"/>`;
            y += 31 * theme_1.S;
        });
        y += 6 * theme_1.S;
    }
    if (debts) {
        out += `<g data-debts="1">` + sectionLabel((0, chart_labels_1.chartLabel)(ctx.lang, 'debtsBlock'), y);
        y += 24 * theme_1.S;
        const half = w / 2;
        out +=
            `<text x="${x0}" y="${y}" font-size="${9.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'lentLabel'))}</text>` +
                `<text x="${x0 + half}" y="${y}" font-size="${9.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'borrowedLabel'))}</text>`;
        y += 18 * theme_1.S;
        out +=
            `<text x="${x0}" y="${y}" font-size="${17 * theme_1.S}" font-weight="700" fill="${theme_1.COLORS.income}">${(0, theme_1.escapeXml)(whole(debts.lentRemaining))}</text>` +
                `<text x="${x0 + half}" y="${y}" font-size="${17 * theme_1.S}" font-weight="700" fill="${theme_1.COLORS.negative}">${(0, theme_1.escapeXml)(whole(debts.borrowedRemaining))}</text>`;
        y += 26 * theme_1.S;
        debts.top.slice(0, MAX_DEBT_ROWS).forEach((d, i) => {
            const color = d.direction === 'lent' ? theme_1.COLORS.income : theme_1.COLORS.negative;
            out +=
                `<g data-debt-row="${i}">` +
                    `<circle cx="${x0 + 2.4 * theme_1.S}" cy="${(y - 3.5 * theme_1.S).toFixed(1)}" r="${2.4 * theme_1.S}" fill="${color}"/>` +
                    `<text x="${x0 + 10 * theme_1.S}" y="${y}" font-size="${11 * theme_1.S}" font-weight="500" fill="${theme_1.COLORS.headline}">${(0, theme_1.escapeXml)((0, theme_1.truncateLabel)(d.name, 22, (0, chart_labels_1.chartLabel)(ctx.lang, 'unnamedDebt')))}</text>` +
                    `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)(whole(d.remaining))}</text>` +
                    `</g>`;
            y += 25 * theme_1.S;
        });
        out += `</g>`;
    }
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=goals-debts.svg.js.map