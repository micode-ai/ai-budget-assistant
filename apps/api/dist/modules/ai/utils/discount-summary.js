"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DISCOUNT_RECENT_RECEIPTS = exports.DISCOUNT_TOP_MERCHANTS = void 0;
exports.summariseDiscounts = summariseDiscounts;
exports.DISCOUNT_TOP_MERCHANTS = 5;
exports.DISCOUNT_RECENT_RECEIPTS = 5;
const round2 = (value) => Math.round(value * 100) / 100;
const payeeOf = (row) => row.merchant?.trim() || row.description?.trim() || null;
const isoDay = (date) => date instanceof Date ? date.toISOString().slice(0, 10) : String(date).slice(0, 10);
function summariseDiscounts(rows, convert, limits) {
    const totalsByCurrency = {};
    const merchantMap = new Map();
    const receipts = [];
    let total = 0;
    let receiptCount = 0;
    let unconvertedCount = 0;
    for (const row of rows) {
        const native = Number(row.discountAmount);
        if (!Number.isFinite(native) || native <= 0)
            continue;
        const currency = row.currencyCode || '';
        if (currency) {
            totalsByCurrency[currency] = (totalsByCurrency[currency] ?? 0) + native;
        }
        const converted = convert(native, currency);
        if (converted == null || !Number.isFinite(converted)) {
            unconvertedCount += 1;
            continue;
        }
        total += converted;
        receiptCount += 1;
        const payee = payeeOf(row);
        if (payee) {
            const entry = merchantMap.get(payee) ?? { merchant: payee, amount: 0, receiptCount: 0 };
            entry.amount += converted;
            entry.receiptCount += 1;
            merchantMap.set(payee, entry);
        }
        receipts.push({ date: isoDay(row.date), merchant: payee, amount: round2(converted), expenseId: row.id });
    }
    for (const code of Object.keys(totalsByCurrency)) {
        totalsByCurrency[code] = round2(totalsByCurrency[code]);
    }
    return {
        total: round2(total),
        receiptCount,
        totalsByCurrency,
        byMerchant: Array.from(merchantMap.values())
            .sort((a, b) => b.amount - a.amount)
            .slice(0, limits?.merchants ?? exports.DISCOUNT_TOP_MERCHANTS)
            .map((m) => ({ ...m, amount: round2(m.amount) })),
        recent: receipts
            .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
            .slice(0, limits?.recent ?? exports.DISCOUNT_RECENT_RECEIPTS),
        unconvertedCount,
    };
}
//# sourceMappingURL=discount-summary.js.map