"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolvePickerTier = resolvePickerTier;
async function resolvePickerTier(subscriptions, userId, logger) {
    try {
        const sub = await subscriptions.getOrCreateSubscription(userId);
        return sub.tier === 'pro' || sub.tier === 'business' ? sub.tier : 'free';
    }
    catch (err) {
        logger.warn(`tier lookup failed, drawing locks as free: ${err instanceof Error ? err.message : err}`);
        return 'free';
    }
}
//# sourceMappingURL=picker-tier.js.map