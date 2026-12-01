"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.developerUnreadTotal = developerUnreadTotal;
async function developerUnreadTotal(prisma) {
    const agg = await prisma.supportThread.aggregate({ where: { muted: false }, _sum: { developerUnreadCount: true } });
    return agg._sum.developerUnreadCount ?? 0;
}
//# sourceMappingURL=support-unread.js.map