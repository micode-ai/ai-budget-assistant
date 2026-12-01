"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECEIPT_CHECK_DEFAULTS = void 0;
exports.perUnitPrice = perUnitPrice;
exports.median = median;
exports.groupReceiptLines = groupReceiptLines;
exports.checkReceiptPrices = checkReceiptPrices;
exports.resolveReceiptCheckConfig = resolveReceiptCheckConfig;
const DAY_MS = 24 * 60 * 60 * 1000;
exports.RECEIPT_CHECK_DEFAULTS = {
    lookbackWeeks: 12,
    minPoints: 2,
    minRisePct: 15,
    maxRisePct: 100,
    minAmount: 1.0,
    maxFindings: 5,
};
function round2(n) {
    return Math.round(n * 100) / 100;
}
function round1(n) {
    return Math.round(n * 10) / 10;
}
function normalizeName(name) {
    return name.trim().toLowerCase();
}
function perUnitPrice(item) {
    const quantity = Number(item.quantity);
    if (quantity > 1) {
        return Number(item.totalPrice) / quantity;
    }
    const unitPrice = Number(item.unitPrice);
    if (Number.isFinite(unitPrice) && unitPrice > 0) {
        return unitPrice;
    }
    return Number(item.totalPrice);
}
function median(values) {
    if (values.length === 0)
        throw new Error('median of an empty list');
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
function groupReceiptLines(lines) {
    const groups = new Map();
    for (const line of lines) {
        const name = line.canonicalName?.trim();
        if (!name)
            continue;
        const quantity = line.quantity > 0 ? line.quantity : 1;
        const key = normalizeName(name);
        const group = groups.get(key) ?? { canonicalName: name, quantity: 0, total: 0 };
        group.quantity += quantity;
        group.total += line.unitPrice * quantity;
        groups.set(key, group);
    }
    return [...groups.values()].map((g) => ({
        canonicalName: g.canonicalName,
        quantity: g.quantity,
        unitPrice: g.total / g.quantity,
    }));
}
function checkReceiptPrices(input) {
    const cfg = input.config ?? exports.RECEIPT_CHECK_DEFAULTS;
    const cutoff = new Date(input.now.getTime() - cfg.lookbackWeeks * 7 * DAY_MS);
    const historyByName = new Map();
    for (const h of input.history)
        historyByName.set(normalizeName(h.canonicalName), h);
    const communityByName = new Map();
    for (const c of input.community ?? [])
        communityByName.set(normalizeName(c.canonicalName), c);
    const findings = [];
    let evaluated = 0;
    let droppedByCap = 0;
    for (const line of groupReceiptLines(input.lines)) {
        if (!Number.isFinite(line.unitPrice) || line.unitPrice <= 0)
            continue;
        const normalizedName = normalizeName(line.canonicalName);
        const history = historyByName.get(normalizedName);
        if (history && history.currency !== input.currencyCode)
            continue;
        const points = (history?.points ?? []).filter((p) => new Date(p.date).getTime() >= cutoff.getTime());
        let baseline;
        let source;
        let pointCount;
        if (points.length > 0 && points.length >= cfg.minPoints) {
            baseline = median(points.map((p) => p.price));
            source = 'personal';
            pointCount = points.length;
        }
        else {
            const community = communityByName.get(normalizedName);
            if (!community || community.currency !== input.currencyCode)
                continue;
            baseline = community.medianPrice;
            source = 'community';
            pointCount = 0;
        }
        if (baseline <= 0)
            continue;
        evaluated++;
        const changePct = ((line.unitPrice - baseline) / baseline) * 100;
        if (changePct < cfg.minRisePct)
            continue;
        if (changePct > cfg.maxRisePct) {
            droppedByCap++;
            continue;
        }
        const overpaidAmount = (line.unitPrice - baseline) * line.quantity;
        if (overpaidAmount < cfg.minAmount)
            continue;
        findings.push({
            canonicalName: line.canonicalName,
            merchant: input.merchant,
            currencyCode: input.currencyCode,
            paidUnitPrice: round2(line.unitPrice),
            baselineUnitPrice: round2(baseline),
            quantity: line.quantity,
            changePct: round1(changePct),
            overpaidAmount: round2(overpaidAmount),
            source,
            confidence: pointCount >= 3 ? 'high' : 'low',
        });
    }
    findings.sort((a, b) => b.overpaidAmount - a.overpaidAmount);
    return {
        findings: findings.slice(0, cfg.maxFindings),
        stats: { evaluated, droppedByCap },
    };
}
function num(raw, fallback) {
    if (raw === undefined || raw.trim() === '')
        return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
}
function nonNegative(n) {
    return Math.max(0, n);
}
function resolveReceiptCheckConfig(env) {
    return {
        lookbackWeeks: nonNegative(num(env.RECEIPT_CHECK_LOOKBACK_WEEKS, exports.RECEIPT_CHECK_DEFAULTS.lookbackWeeks)),
        minPoints: nonNegative(num(env.RECEIPT_CHECK_MIN_POINTS, exports.RECEIPT_CHECK_DEFAULTS.minPoints)),
        minRisePct: nonNegative(num(env.RECEIPT_CHECK_MIN_RISE_PCT, exports.RECEIPT_CHECK_DEFAULTS.minRisePct)),
        maxRisePct: nonNegative(num(env.RECEIPT_CHECK_MAX_RISE_PCT, exports.RECEIPT_CHECK_DEFAULTS.maxRisePct)),
        minAmount: nonNegative(num(env.RECEIPT_CHECK_MIN_AMOUNT, exports.RECEIPT_CHECK_DEFAULTS.minAmount)),
        maxFindings: nonNegative(num(env.RECEIPT_CHECK_MAX_FINDINGS, exports.RECEIPT_CHECK_DEFAULTS.maxFindings)),
    };
}
//# sourceMappingURL=receipt-check.util.js.map