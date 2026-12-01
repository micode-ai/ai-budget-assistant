"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildByCategorySvg = buildByCategorySvg;
const chart_labels_1 = require("../chart-labels");
const theme_1 = require("./theme");
function buildByCategorySvg(data, ctx) {
    const fmt = (n) => (0, theme_1.formatAmount)(n, ctx.currency, ctx.locale);
    return ((0, theme_1.svgOpen)() +
        (0, theme_1.header)(data.title, fmt(data.total)) +
        (0, theme_1.rankedRows)(data.rows, ctx, (0, chart_labels_1.chartLabel)(ctx.lang, 'unnamed')) +
        (0, theme_1.footer)(ctx.lang, ctx.fxApproximate) +
        '</svg>');
}
//# sourceMappingURL=by-category.svg.js.map