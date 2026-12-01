"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildMemberSplitSvg = buildMemberSplitSvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
function buildMemberSplitSvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    return ((0, theme_1.svgOpen)() +
        (0, theme_1.header)(data.title, fmt(data.total)) +
        `<text x="${theme_1.MARGIN}" y="${96 * theme_1.S}" font-size="${10.5 * theme_1.S}" fill="${theme_1.COLORS.secondary}">${(0, theme_1.escapeXml)((0, chart_labels_1.chartLabel)(ctx.lang, 'memberTitle'))}</text>` +
        (0, theme_1.rankedRows)(data.rows, ctx, (0, chart_labels_1.chartLabel)(ctx.lang, 'unnamedMember'), {
            top: 122 * theme_1.S,
            pitch: 31.5 * theme_1.S,
        }) +
        (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) +
        '</svg>');
}
//# sourceMappingURL=member-split.svg.js.map