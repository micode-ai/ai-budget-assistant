"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveShoppingList = resolveShoppingList;
exports.buildGuestListUrl = buildGuestListUrl;
async function resolveShoppingList(prisma, accountId, idOrClientId) {
    return prisma.shoppingList.findFirst({
        where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
    });
}
const GUEST_LINK_BASE = process.env.APP_PUBLIC_URL || 'https://api.ai-budget.pl';
function buildGuestListUrl(token) {
    return `${GUEST_LINK_BASE}/sl/${token}`;
}
//# sourceMappingURL=shopping-list.util.js.map