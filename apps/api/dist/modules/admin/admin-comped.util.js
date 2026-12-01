"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COMPED_SUB_WHERE = exports.PAID_SUB_WHERE = void 0;
exports.isComplimentarySub = isComplimentarySub;
exports.isStripePaidSub = isStripePaidSub;
const PAID_TIERS = ['pro', 'business'];
function isActivePaidTier(sub) {
    return sub.status === 'active' && PAID_TIERS.includes(sub.tier);
}
function isComplimentarySub(sub) {
    if (!sub)
        return false;
    return isActivePaidTier(sub) && !sub.stripeSubscriptionId;
}
function isStripePaidSub(sub) {
    if (!sub)
        return false;
    return isActivePaidTier(sub) && !!sub.stripeSubscriptionId;
}
exports.PAID_SUB_WHERE = {
    tier: { in: [...PAID_TIERS] },
    status: 'active',
    stripeSubscriptionId: { not: null },
};
exports.COMPED_SUB_WHERE = {
    tier: { in: [...PAID_TIERS] },
    status: 'active',
    stripeSubscriptionId: null,
};
//# sourceMappingURL=admin-comped.util.js.map