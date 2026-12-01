"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.monthBucket = monthBucket;
exports.shieldDedupKey = shieldDedupKey;
function monthBucket(d) {
    const utcMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    return new Date(utcMidnight).toISOString().slice(0, 7);
}
function shieldDedupKey(canonicalName, periodMonth) {
    return `shield:${canonicalName}:${periodMonth}`;
}
//# sourceMappingURL=insight-notification-dedup.util.js.map