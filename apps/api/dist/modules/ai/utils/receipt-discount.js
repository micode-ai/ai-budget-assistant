"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isDiscountLine = isDiscountLine;
exports.extractReceiptDiscounts = extractReceiptDiscounts;
const DISCOUNT_LABEL = /(rabat|opust|upust|zni[żz]k|obni[żz]k|promocj|kupon|coupon|voucher|gutschein|descuento|sconto|remise|zaoszczędzono|zaoszczędził|saved|скидк|знижк|savings)/i;
function isDiscountLine(item) {
    if (!(Number(item.totalPrice) < 0))
        return false;
    return DISCOUNT_LABEL.test(item.description ?? '');
}
function extractReceiptDiscounts(items, existingDiscount) {
    const products = [];
    let fromLines = 0;
    let removedCount = 0;
    let basketDiscount = 0;
    const discountLines = [];
    for (const it of items) {
        if (isDiscountLine(it)) {
            fromLines += Math.abs(Number(it.totalPrice));
            discountLines.push({ description: it.description, amount: Math.abs(Number(it.totalPrice)) });
            removedCount += 1;
        }
    }
    let discountIdx = 0;
    for (const it of items) {
        if (isDiscountLine(it))
            continue;
        let matchedDiscount = null;
        if (discountIdx < discountLines.length) {
            const discountLine = discountLines[discountIdx];
            const discountDesc = discountLine.description?.toLowerCase() ?? '';
            const itemDesc = it.description?.toLowerCase() ?? '';
            if (itemDesc.includes(discountDesc) || discountDesc.includes(itemDesc)) {
                matchedDiscount = discountLine.amount;
                discountIdx++;
            }
        }
        if (matchedDiscount !== null) {
            products.push({
                ...it,
                lineDiscount: (it.lineDiscount ?? 0) + matchedDiscount,
            });
        }
        else {
            products.push({ ...it });
        }
    }
    for (let i = discountIdx; i < discountLines.length; i++) {
        basketDiscount += discountLines[i].amount;
    }
    const finalBasketDiscount = fromLines > 0
        ? Math.round((Math.max(existingDiscount ?? 0, fromLines)) * 100) / 100
        : existingDiscount;
    return { items: products, discount: finalBasketDiscount, removedCount, basketDiscount: finalBasketDiscount };
}
//# sourceMappingURL=receipt-discount.js.map