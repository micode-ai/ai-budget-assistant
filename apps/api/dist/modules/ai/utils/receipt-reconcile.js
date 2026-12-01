"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECEIPT_RECONCILE_TOLERANCE_PCT = void 0;
exports.reconciliationGapPct = reconciliationGapPct;
exports.isDiscountAlreadyInLines = isDiscountAlreadyInLines;
exports.needsReread = needsReread;
exports.betterRead = betterRead;
exports.buildCorrectionNote = buildCorrectionNote;
exports.withCorrection = withCorrection;
exports.RECEIPT_RECONCILE_TOLERANCE_PCT = 5;
const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
function reconciliationGapPct(receipt) {
    const total = positive(receipt.total);
    if (!total)
        return null;
    const lines = receipt.items ?? [];
    if (lines.length === 0)
        return null;
    if (lines.some((line) => !Number.isFinite(Number(line?.totalPrice))))
        return null;
    const linesTotal = lines.reduce((sum, line) => sum + Number(line?.totalPrice ?? 0), 0);
    if (linesTotal <= 0)
        return null;
    const lineDiscounts = lines.reduce((sum, line) => {
        const discount = Number(line?.lineDiscount);
        return sum + (Number.isFinite(discount) ? discount : 0);
    }, 0);
    const basketDiscount = positive(receipt.discount) ?? 0;
    const effectiveDiscount = Math.max(basketDiscount, lineDiscounts);
    const expected = linesTotal - effectiveDiscount + positive(receipt.deposit);
    return (Math.abs(expected - total) / Math.max(total, linesTotal)) * 100;
}
function isDiscountAlreadyInLines(receipt, tolerancePct) {
    if (!positive(receipt.discount))
        return false;
    const withDiscount = reconciliationGapPct(receipt);
    if (withDiscount === null || withDiscount <= tolerancePct)
        return false;
    const withoutDiscount = reconciliationGapPct({ ...receipt, discount: null });
    if (withoutDiscount === null)
        return false;
    return withoutDiscount <= tolerancePct;
}
function needsReread(receipt, tolerancePct) {
    const gap = reconciliationGapPct(receipt);
    return gap !== null && gap > tolerancePct;
}
function betterRead(first, second) {
    const firstGap = reconciliationGapPct(first);
    const secondGap = reconciliationGapPct(second);
    if (secondGap === null)
        return first;
    if (firstGap === null)
        return second;
    return secondGap < firstGap ? second : first;
}
function buildCorrectionNote(receipt, gapPct) {
    const lines = receipt.items ?? [];
    const linesTotal = lines.reduce((sum, line) => sum + Number(line?.totalPrice ?? 0), 0);
    const money = (value) => value.toFixed(2);
    const parts = [
        'RE-READ REQUIRED — your previous answer did not add up.',
        `The line items you returned sum to ${money(linesTotal)}, but the receipt says: total ${money(positive(receipt.total))}, discounts ${money(positive(receipt.discount))}, returnable-packaging deposit ${money(positive(receipt.deposit))}.`,
        `Sum(line values) - discounts + deposit must equal the total; yours is off by ${gapPct.toFixed(1)}%.`,
    ];
    if (positive(receipt.subtotal) > 0) {
        parts.push(`You also reported a subtotal of ${money(positive(receipt.subtotal))} — that figure is printed on the receipt and your own line items contradict it. Make the lines match it.`);
    }
    const lineDiscounts = lines.reduce((sum, line) => {
        const discount = Number(line?.lineDiscount);
        return sum + (Number.isFinite(discount) ? discount : 0);
    }, 0);
    const basketDiscount = positive(receipt.discount) ?? 0;
    const effectiveDiscount = Math.max(basketDiscount, lineDiscounts);
    const expected = linesTotal - effectiveDiscount + positive(receipt.deposit);
    if (expected > positive(receipt.total)) {
        parts.push('Your line values came out too high. The error is almost always in the quantity column (Ilość), not in the prices: a pack size printed inside the product NAME ("3x72szt", "4x130G") is NOT a quantity, and a line bought once must have quantity 1 even when its name contains a multiplier.', 'Re-read every quantity from the Ilość column and every line value from the value column (Wartość).');
    }
    else {
        parts.push('Your line values came out too low, so this is NOT a quantity error — a pack multiplier can only make a sum too large. Re-read the price and value columns.', "Two misreads produce exactly this: a dropped leading digit (14,69 read as 4,69; 16,99 as 6,99), and taking the number from the OPUST / discount row printed BENEATH a line instead of the line's own value (2 x 10,49 = 20,98 read as 2 x 5,27, where 5,27 was that line's OPUST).", "Each product line's value is on the product line itself; a discount row (OPUST, RABAT, СКИДКА, ЗНИЖКА, DISCOUNT) belongs to the line above it and is never a line of its own.");
    }
    parts.push('Do not change the total, the discount or the deposit — re-read only the line items.');
    return parts.join(' ');
}
function withCorrection(request, note) {
    const req = request;
    const message = req?.messages?.[0];
    if (!message)
        return request;
    if (typeof message.content === 'string') {
        return {
            ...req,
            messages: [{ ...message, content: `${message.content}\n\n${note}` }, ...req.messages.slice(1)],
        };
    }
    if (Array.isArray(message.content)) {
        const index = message.content.findIndex((part) => part?.type === 'text' && typeof part.text === 'string');
        if (index === -1)
            return request;
        const content = message.content.map((part, i) => i === index ? { ...part, text: `${part.text}\n\n${note}` } : part);
        return { ...req, messages: [{ ...message, content }, ...req.messages.slice(1)] };
    }
    return request;
}
//# sourceMappingURL=receipt-reconcile.js.map