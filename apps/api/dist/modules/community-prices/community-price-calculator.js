"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_AGG_OPTIONS = exports.DEFAULT_CHEAPEST_MAX_DROP_PCT = exports.DEFAULT_MIN_TRUSTED = exports.DEFAULT_K_ANONYMITY = void 0;
exports.bucketContributorCount = bucketContributorCount;
exports.evaluateCommunityCell = evaluateCommunityCell;
exports.aggregateCommunityPrices = aggregateCommunityPrices;
exports.aggregateCommunityMap = aggregateCommunityMap;
exports.DEFAULT_K_ANONYMITY = 5;
exports.DEFAULT_MIN_TRUSTED = 2;
exports.DEFAULT_CHEAPEST_MAX_DROP_PCT = 30;
const MIN_PRIOR_CLUSTERS = 3;
const MAD_Z = 3.5;
const MAD_FLOOR_SHARE = 0.05;
const COUNT_BUCKETS = [50, 20, 10, 5];
const MAX_ROWS_PER_CLUSTER = 3;
exports.DEFAULT_AGG_OPTIONS = {
    k: exports.DEFAULT_K_ANONYMITY,
    minTrusted: exports.DEFAULT_MIN_TRUSTED,
    minWeeks: 1,
    cheapestMaxDropPct: exports.DEFAULT_CHEAPEST_MAX_DROP_PCT,
};
function round2(n) {
    return Math.round(n * 100) / 100;
}
function titleCase(s) {
    return s
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
}
function majorityCurrency(rows) {
    const counts = new Map();
    for (const r of rows)
        counts.set(r.currencyCode, (counts.get(r.currencyCode) ?? 0) + 1);
    if (counts.size === 0)
        return '';
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}
function medianOf(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    if (n === 0)
        return 0;
    const mid = Math.floor(n / 2);
    return n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
function bucketContributorCount(n) {
    for (const b of COUNT_BUCKETS)
        if (n >= b)
            return b;
    return n;
}
function clusterValues(rows, clusterMap) {
    const byCluster = new Map();
    for (const r of rows) {
        const id = clusterMap?.get(r.contributorKey) ?? r.contributorKey;
        const arr = byCluster.get(id) ?? [];
        arr.push(r);
        byCluster.set(id, arr);
    }
    return [...byCluster.entries()].map(([clusterId, rs]) => ({
        clusterId,
        price: medianOf(rs.map((r) => r.price)),
        trusted: rs.some((r) => r.trusted === true),
        rows: rs.length,
    }));
}
function madFilter(values) {
    if (values.length < 3)
        return values;
    const prices = values.map((v) => v.price);
    const med = medianOf(prices);
    if (med <= 0)
        return values;
    const mad = medianOf(prices.map((p) => Math.abs(p - med)));
    const limit = MAD_Z * 1.4826 * Math.max(mad, MAD_FLOOR_SHARE * med);
    return values.filter((v) => Math.abs(v.price - med) <= limit);
}
function evaluateCommunityCell(group, opts) {
    const distinctWeeks = new Set(group.map((g) => g.ingestWeek ?? g.weekStart ?? '')).size;
    if (distinctWeeks < opts.minWeeks)
        return null;
    if (opts.minWeeks >= 2) {
        const clusters = new Set(group.map((g) => opts.clusterMap?.get(g.contributorKey) ?? g.contributorKey));
        if (clusters.size < 2)
            return null;
    }
    const inWindow = opts.displayFromWeek
        ? group.filter((g) => (g.weekStart ?? '') >= opts.displayFromWeek)
        : group;
    const survivors = madFilter(clusterValues(inWindow, opts.clusterMap));
    if (survivors.length < opts.k)
        return null;
    if (survivors.filter((v) => v.trusted).length < opts.minTrusted)
        return null;
    const medianPrice = round2(medianOf(survivors.map((v) => v.price)));
    let badgeEligible = true;
    if (opts.displayFromWeek && opts.cheapestMaxDropPct > 0) {
        const prior = group.filter((g) => (g.weekStart ?? '') < opts.displayFromWeek);
        const priorValues = madFilter(clusterValues(prior, opts.clusterMap));
        if (priorValues.length >= MIN_PRIOR_CLUSTERS) {
            const priorMedian = medianOf(priorValues.map((v) => v.price));
            badgeEligible = medianPrice >= (1 - opts.cheapestMaxDropPct / 100) * priorMedian;
        }
    }
    return {
        medianPrice,
        receiptCount: survivors.reduce((s, v) => s + Math.min(v.rows, MAX_ROWS_PER_CLUSTER), 0),
        clusterCount: survivors.length,
        badgeEligible,
    };
}
function aggregateCommunityPrices(rows, options = {}) {
    if (rows.length === 0)
        return { currency: '', stores: [] };
    const opts = { ...exports.DEFAULT_AGG_OPTIONS, ...options };
    const currency = majorityCurrency(rows);
    const byStore = new Map();
    for (const r of rows) {
        if (r.currencyCode !== currency)
            continue;
        const arr = byStore.get(r.merchantNormalized) ?? [];
        arr.push(r);
        byStore.set(r.merchantNormalized, arr);
    }
    const evaluated = [];
    for (const [merchant, group] of byStore.entries()) {
        const cell = evaluateCommunityCell(group, opts);
        if (!cell)
            continue;
        evaluated.push({
            badgeEligible: cell.badgeEligible,
            store: {
                merchantName: titleCase(merchant),
                medianPrice: cell.medianPrice,
                receiptCount: bucketContributorCount(cell.receiptCount),
                contributorCount: bucketContributorCount(cell.clusterCount),
                currencyCode: currency,
                isCheapest: false,
            },
        });
    }
    evaluated.sort((a, b) => a.store.medianPrice - b.store.medianPrice || b.store.contributorCount - a.store.contributorCount);
    if (evaluated.length > 0 && evaluated[0].badgeEligible)
        evaluated[0].store.isCheapest = true;
    return { currency, stores: evaluated.map((e) => e.store) };
}
function aggregateCommunityMap(rows, options = {}) {
    if (rows.length === 0)
        return [];
    const opts = { ...exports.DEFAULT_AGG_OPTIONS, ...options };
    const currency = majorityCurrency(rows);
    const byMerchant = new Map();
    for (const r of rows) {
        if (r.currencyCode !== currency)
            continue;
        let regions = byMerchant.get(r.merchantNormalized);
        if (!regions) {
            regions = new Map();
            byMerchant.set(r.merchantNormalized, regions);
        }
        const arr = regions.get(r.region) ?? [];
        arr.push(r);
        regions.set(r.region, arr);
    }
    const out = [];
    for (const [merchant, regions] of byMerchant) {
        for (const [region, group] of regions) {
            const cell = evaluateCommunityCell(group, opts);
            if (!cell)
                continue;
            out.push({
                merchantNormalized: merchant,
                merchantName: titleCase(merchant),
                region,
                medianPrice: cell.medianPrice,
                currencyCode: currency,
                receiptCount: bucketContributorCount(cell.receiptCount),
                badgeEligible: cell.badgeEligible,
            });
        }
    }
    out.sort((a, b) => a.medianPrice - b.medianPrice);
    return out;
}
//# sourceMappingURL=community-price-calculator.js.map