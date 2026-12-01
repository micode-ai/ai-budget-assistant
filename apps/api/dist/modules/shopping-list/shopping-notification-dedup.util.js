"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.weekBucket = weekBucket;
exports.restockDedupKey = restockDedupKey;
exports.dealDedupKey = dealDedupKey;
const DAY_MS = 86_400_000;
function weekBucket(d) {
    const utcMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const dayNum = (new Date(utcMidnight).getUTCDay() + 6) % 7;
    const monday = new Date(utcMidnight - dayNum * DAY_MS);
    return monday.toISOString().slice(0, 10);
}
function restockDedupKey(canonicalName, lastPurchaseISO) {
    return `restock:${canonicalName}:${lastPurchaseISO}`;
}
function dealDedupKey(canonicalName, merchant, week) {
    return `deal:${canonicalName}:${merchant}:${week}`;
}
//# sourceMappingURL=shopping-notification-dedup.util.js.map