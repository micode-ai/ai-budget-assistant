"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationDedupLedger = void 0;
const client_1 = require("@prisma/client");
const DAY_MS = 86_400_000;
function isP2002(e) {
    return e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
class NotificationDedupLedger {
    constructor(delegate) {
        this.delegate = delegate;
    }
    async tryRecord(accountId, type, dedupKey) {
        try {
            await this.delegate.create({ data: { accountId, type, dedupKey } });
            return true;
        }
        catch (e) {
            if (isP2002(e))
                return false;
            throw e;
        }
    }
    async withinFloor(accountId, type, minGapDays, now = new Date()) {
        if (minGapDays <= 0)
            return false;
        const last = await this.delegate.findFirst({
            where: { accountId, type },
            orderBy: { sentAt: 'desc' },
            select: { sentAt: true },
        });
        if (!last)
            return false;
        return now.getTime() - last.sentAt.getTime() < minGapDays * DAY_MS;
    }
    async deleteOlderThan(days, now = new Date()) {
        const cutoff = new Date(now.getTime() - days * DAY_MS);
        const { count } = await this.delegate.deleteMany({ where: { sentAt: { lt: cutoff } } });
        return count;
    }
}
exports.NotificationDedupLedger = NotificationDedupLedger;
//# sourceMappingURL=notification-dedup-ledger.js.map