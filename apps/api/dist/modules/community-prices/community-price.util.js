"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COMMUNITY_TRUSTED_TENURE_DAYS = exports.COMMUNITY_MIN_CONTRIBUTOR_EXPENSES = exports.COMMUNITY_MIN_ACCOUNT_AGE_DAYS = void 0;
exports.mondayOfWeek = mondayOfWeek;
exports.regionBucket = regionBucket;
exports.computeContributorKey = computeContributorKey;
exports.normalizeCommunityMerchant = normalizeCommunityMerchant;
exports.isEligibleContributor = isEligibleContributor;
exports.isTrustedContributor = isTrustedContributor;
const crypto_1 = require("crypto");
const merchants_pl_1 = require("../import-bank/merchants/merchants-pl");
const admin_comped_util_1 = require("../admin/admin-comped.util");
exports.COMMUNITY_MIN_ACCOUNT_AGE_DAYS = 7;
exports.COMMUNITY_MIN_CONTRIBUTOR_EXPENSES = 15;
exports.COMMUNITY_TRUSTED_TENURE_DAYS = 60;
function mondayOfWeek(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
}
function roundGrid(n) {
    return n.toFixed(1);
}
function regionBucket(lat, lng, city) {
    const cleaned = city?.replace(/\s+/g, ' ').trim().toLowerCase();
    if (cleaned)
        return cleaned;
    return `grid:${roundGrid(lat)}|${roundGrid(lng)}`;
}
function computeContributorKey(salt, userId) {
    return (0, crypto_1.createHash)('sha256').update(`${salt}:u:${userId}`).digest('hex');
}
function normalizeCommunityMerchant(merchant) {
    if (!merchant)
        return null;
    const n = (0, merchants_pl_1.normalizeMerchantPL)(merchant)?.trim().toLowerCase();
    return n ? n : null;
}
function isEligibleContributor(accountAgeDays, expenseCount, minAgeDays, minExpenses) {
    return accountAgeDays >= minAgeDays && expenseCount >= minExpenses;
}
function isTrustedContributor(accountAgeDays, sub, trustedTenureDays) {
    return accountAgeDays >= trustedTenureDays || (0, admin_comped_util_1.isStripePaidSub)(sub);
}
//# sourceMappingURL=community-price.util.js.map