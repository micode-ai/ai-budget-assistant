"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildTopMerchantsSvg = buildTopMerchantsSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
function buildTopMerchantsSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    const foot = data.noMerchantAmount > 0;
    let out = (0, theme_1.svgOpen)() + (0, theme_1.header)(data.title, fmt(data.total));
    if (foot) {
        out += `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'noMerchant', { amount: fmt(data.noMerchantAmount) }))}</text>`;
    }
    out += (0, theme_1.rankedRows)(data.rows, ctx, (0, chart_labels_1.chartLabel)(ctx.lang, 'unnamedMerchant'), foot ? { top: 122 * theme_1.S, pitch: 31.5 * theme_1.S } : {});
    return out + (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) + '</svg>';
}
//# sourceMappingURL=top-merchants.svg.js.map