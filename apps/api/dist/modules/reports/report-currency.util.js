"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.needsConversion = needsConversion;
exports.convertRowsToBase = convertRowsToBase;
exports.buildCategoryTotals = buildCategoryTotals;
const fx_1 = require("../../common/utils/fx");
function needsConversion(rows, baseCurrency) {
    return rows.some((r) => r.currencyCode !== baseCurrency);
}
function convertRowsToBase(rows, baseCurrency, rates) {
    const out = [];
    let total = 0;
    let fxConverted = false;
    let fxApproximate = false;
    for (const row of rows) {
        const amount = Number(row.amount);
        if (!Number.isFinite(amount)) {
            fxApproximate = true;
            continue;
        }
        if (row.currencyCode === baseCurrency) {
            out.push({ row, baseAmount: amount });
            total += amount;
            continue;
        }
        const converted = (0, fx_1.convertAmount)(amount, row.currencyCode, baseCurrency, rates);
        if (converted === null) {
            fxApproximate = true;
            continue;
        }
        fxConverted = true;
        out.push({ row, baseAmount: converted });
        total += converted;
    }
    return { rows: out, total: Math.round(total * 100) / 100, fxConverted, fxApproximate };
}
function buildCategoryTotals(converted, categoryNameOf, total, uncategorizedLabel = 'Uncategorized') {
    const byName = new Map();
    for (const { row, baseAmount } of converted) {
        const name = categoryNameOf(row) || uncategorizedLabel;
        byName.set(name, (byName.get(name) || 0) + baseAmount);
    }
    return Array.from(byName.entries())
        .map(([name, amount]) => ({
        name,
        amount: Math.round(amount * 100) / 100,
        percentage: total > 0 ? (amount / total) * 100 : 0,
    }))
        .sort((a, b) => b.amount - a.amount);
}
//# sourceMappingURL=report-currency.util.js.map