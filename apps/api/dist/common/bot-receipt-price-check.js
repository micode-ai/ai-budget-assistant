"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildPriceCheckLine = buildPriceCheckLine;
function buildPriceCheckLine(receipt, translate, lang) {
    const findings = receipt.priceFindings ?? [];
    if (findings.length === 0)
        return '';
    const total = findings.reduce((sum, f) => sum + f.overpaidAmount, 0);
    return translate('priceCheckSummary', lang, {
        count: String(findings.length),
        amount: `${total.toFixed(2)} ${findings[0].currencyCode}`,
    });
}
//# sourceMappingURL=bot-receipt-price-check.js.map