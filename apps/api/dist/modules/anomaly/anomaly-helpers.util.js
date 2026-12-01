"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.USER_ENTERED_SOURCES = exports.SPIKE_THRESHOLD_PERCENT = exports.PRICE_INCREASE_FACTOR = exports.DUP_DAY_MS = exports.DAY_MS = void 0;
exports.expensePayee = expensePayee;
exports.payeesLooselyMatch = payeesLooselyMatch;
exports.isPushReceiptPair = isPushReceiptPair;
exports.pickPushReceiptCounterpart = pickPushReceiptCounterpart;
exports.isUserEnteredSource = isUserEnteredSource;
exports.isManualReceiptPair = isManualReceiptPair;
exports.pickManualReceiptCounterpart = pickManualReceiptCounterpart;
exports.normalizeMerchant = normalizeMerchant;
exports.suppressionSubject = suppressionSubject;
exports.monthKey = monthKey;
exports.detectCycle = detectCycle;
exports.DAY_MS = 24 * 60 * 60 * 1000;
exports.DUP_DAY_MS = exports.DAY_MS;
exports.PRICE_INCREASE_FACTOR = 1.1;
exports.SPIKE_THRESHOLD_PERCENT = 30;
function expensePayee(e) {
    return (e.merchant?.trim() || e.description?.trim() || '').toLowerCase();
}
const LOOSE_PAYEE_STOPWORDS = new Set([
    'sp', 'spolka', 'zoo', 'z.o.o', 'sa', 'sklep', 'market', 'store', 'shop', 'polska', 'poland',
    'gmbh', 'ltd', 'inc', 'llc', 'the', 'warszawa', 'krakow', 'wroclaw', 'poznan', 'gdansk', 'lodz',
    'katowice', 'lublin', 'szczecin', 'bydgoszcz', 'gdynia', 'card', 'karta', 'platnosc', 'payment',
]);
function foldPayee(s) {
    return s
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/ł/g, 'l')
        .replace(/Ł/g, 'L')
        .toLowerCase();
}
function significantTokens(s) {
    return foldPayee(s)
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && /[a-z]/.test(t) && !LOOSE_PAYEE_STOPWORDS.has(t));
}
function payeesLooselyMatch(a, b) {
    const flatA = foldPayee(a).replace(/[^a-z0-9]/g, '');
    const flatB = foldPayee(b).replace(/[^a-z0-9]/g, '');
    if (!flatA || !flatB)
        return false;
    return (significantTokens(a).some((t) => flatB.includes(t)) || significantTokens(b).some((t) => flatA.includes(t)));
}
function isPushReceiptPair(a, b) {
    return (a === 'notification' && b === 'ocr') || (a === 'ocr' && b === 'notification');
}
function pickPushReceiptCounterpart(expense, candidates) {
    const counterparts = candidates.filter((c) => isPushReceiptPair(expense.source, c.source));
    if (counterparts.length === 0)
        return null;
    const label = expensePayee(expense);
    const loose = counterparts.find((c) => payeesLooselyMatch(label, expensePayee(c)));
    if (loose)
        return loose;
    return counterparts.length === 1 ? counterparts[0] : null;
}
exports.USER_ENTERED_SOURCES = new Set(['manual', 'voice', 'telegram', 'whatsapp', 'slack']);
function isUserEnteredSource(source) {
    return exports.USER_ENTERED_SOURCES.has(source ?? '');
}
function isManualReceiptPair(a, b) {
    return (isUserEnteredSource(a) && b === 'ocr') || (a === 'ocr' && isUserEnteredSource(b));
}
function pickManualReceiptCounterpart(expense, candidates) {
    const label = expensePayee(expense);
    if (!label)
        return null;
    return (candidates.find((c) => isManualReceiptPair(expense.source, c.source) && payeesLooselyMatch(label, expensePayee(c))) ?? null);
}
function normalizeMerchant(merchant) {
    return merchant.trim().toLowerCase();
}
function suppressionSubject(type, params, categoryId) {
    if (type === 'category_spike') {
        const id = categoryId ?? (typeof params?.categoryId === 'string' ? params.categoryId : null);
        return id ? `cat:${id}` : null;
    }
    const merchant = typeof params?.merchant === 'string' ? normalizeMerchant(params.merchant) : '';
    return merchant ? `m:${merchant}` : null;
}
function monthKey(date) {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
function detectCycle(dates) {
    if (dates.length < 3)
        return null;
    const last = dates.slice(-3);
    const gaps = [
        (last[1].getTime() - last[0].getTime()) / exports.DAY_MS,
        (last[2].getTime() - last[1].getTime()) / exports.DAY_MS,
    ];
    if (gaps.every((g) => g >= 25 && g <= 35))
        return 'monthly';
    if (gaps.every((g) => g >= 6 && g <= 8))
        return 'weekly';
    return null;
}
//# sourceMappingURL=anomaly-helpers.util.js.map