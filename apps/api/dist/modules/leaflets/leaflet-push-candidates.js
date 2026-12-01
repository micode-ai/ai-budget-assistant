"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PUSH_MERCHANT_WINDOW_DAYS = void 0;
exports.pushCandidatePages = pushCandidatePages;
exports.pushableChains = pushableChains;
const paginate_1 = require("../../common/utils/paginate");
const community_price_util_1 = require("../community-prices/community-price.util");
const DAY_MS = 86_400_000;
exports.PUSH_MERCHANT_WINDOW_DAYS = 90;
const BATCH = 500;
function pushCandidatePages(prisma) {
    return (0, paginate_1.paginateById)((cursor) => prisma.user.findMany({
        where: { isActive: true, pushToken: { not: null }, notifyLeafletPromos: true, defaultAccountId: { not: null } },
        select: { id: true, defaultAccountId: true },
        orderBy: { id: 'asc' },
        take: BATCH,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    }), BATCH);
}
async function pushableChains(prisma, accountId, now) {
    const account = await prisma.account.findUnique({ where: { id: accountId }, select: { encryptionTier: true } });
    if (!account || account.encryptionTier >= 2)
        return null;
    const since = new Date(now.getTime() - exports.PUSH_MERCHANT_WINDOW_DAYS * DAY_MS);
    const merchants = await prisma.expense.findMany({
        where: { accountId, isDeleted: false, date: { gte: since }, merchant: { not: null } },
        select: { merchant: true },
        distinct: ['merchant'],
    });
    const chains = new Set();
    for (const m of merchants) {
        const chain = (0, community_price_util_1.normalizeCommunityMerchant)(m.merchant);
        if (chain)
            chains.add(chain);
    }
    return chains;
}
//# sourceMappingURL=leaflet-push-candidates.js.map