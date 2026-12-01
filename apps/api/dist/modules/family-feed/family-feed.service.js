"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var FamilyFeedService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.FamilyFeedService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
let FamilyFeedService = FamilyFeedService_1 = class FamilyFeedService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(FamilyFeedService_1.name);
    }
    groupEvents(events, callerUserId, prStatusMap = new Map()) {
        const groups = [];
        const dayKeys = new Map();
        const seenPrIds = new Set();
        for (const event of events) {
            const date = event.createdAt.toISOString().slice(0, 10);
            const { reactions, myReaction } = this.buildReactions(event.reactions, callerUserId);
            if (event.type === 'EXPENSE_ADDED' || event.type === 'INCOME_ADDED') {
                const groupType = event.type === 'EXPENSE_ADDED' ? 'expenses' : 'incomes';
                const key = `${event.userId}:${date}:${groupType}`;
                if (dayKeys.has(key)) {
                    const g = dayKeys.get(key);
                    g.count += 1;
                    g.totalAmount += event.metadata.amount;
                    g.eventIds.push(event.entityId);
                }
                else {
                    const g = {
                        id: event.id,
                        type: groupType,
                        userId: event.userId,
                        userName: event.user.name,
                        date,
                        count: 1,
                        totalAmount: event.metadata.amount,
                        currency: event.metadata.currency,
                        eventIds: [event.entityId],
                        reactions,
                        myReaction,
                    };
                    dayKeys.set(key, g);
                    groups.push(g);
                }
            }
            else {
                if (seenPrIds.has(event.entityId))
                    continue;
                seenPrIds.add(event.entityId);
                const meta = event.metadata;
                const liveStatus = prStatusMap.get(event.entityId);
                const prStatus = liveStatus ?? (event.type === 'PURCHASE_REQUEST_APPROVED'
                    ? 'APPROVED'
                    : event.type === 'PURCHASE_REQUEST_REJECTED'
                        ? 'REJECTED'
                        : event.type === 'PURCHASE_REQUEST_PURCHASED'
                            ? 'PURCHASED'
                            : 'PENDING');
                const prType = (`purchase_request_${prStatus.toLowerCase()}`);
                groups.push({
                    id: event.id,
                    type: prType,
                    userId: event.userId,
                    userName: event.user.name,
                    date,
                    purchaseRequest: {
                        id: event.entityId,
                        title: meta.title ?? '',
                        amount: meta.amount,
                        currency: meta.currency,
                        status: prStatus,
                    },
                    reactions,
                    myReaction,
                });
            }
        }
        return groups;
    }
    async recordEvent(accountId, userId, type, entityId, metadata) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { type: true },
        });
        if (!account || account.type === 'personal')
            return;
        await this.prisma.familyFeedEvent.create({
            data: { accountId, userId, type: type, entityId, metadata },
        });
    }
    async getFeed(accountId, userId, limit = 100) {
        const safeLimit = Number.isFinite(limit) ? Math.min(Math.max(1, Math.floor(limit)), 100) : 100;
        const events = await this.prisma.familyFeedEvent.findMany({
            where: { accountId },
            orderBy: { createdAt: 'desc' },
            take: safeLimit,
            include: {
                user: { select: { name: true } },
                reactions: { select: { emoji: true, userId: true } },
            },
        });
        const prEntityIds = [
            ...new Set(events
                .filter((e) => e.type.startsWith('PURCHASE_REQUEST'))
                .map((e) => e.entityId)),
        ];
        const prStatusMap = new Map();
        if (prEntityIds.length > 0) {
            const prs = await this.prisma.purchaseRequest.findMany({
                where: { id: { in: prEntityIds }, accountId },
                select: { id: true, status: true },
            });
            for (const pr of prs)
                prStatusMap.set(pr.id, pr.status);
        }
        return this.groupEvents(events, userId, prStatusMap);
    }
    async react(accountId, userId, eventId, emoji) {
        const event = await this.prisma.familyFeedEvent.findFirst({
            where: { id: eventId, accountId },
        });
        if (!event)
            throw new common_1.NotFoundException('Feed event not found');
        await this.prisma.feedReaction.upsert({
            where: { eventId_userId: { eventId, userId } },
            create: { eventId, userId, emoji },
            update: { emoji },
        });
    }
    async removeReaction(accountId, userId, eventId) {
        const event = await this.prisma.familyFeedEvent.findFirst({
            where: { id: eventId, accountId },
        });
        if (!event)
            throw new common_1.NotFoundException('Feed event not found');
        await this.prisma.feedReaction.deleteMany({ where: { eventId, userId } });
    }
    async pruneOldEvents() {
        const cfg = await this.prisma.systemConfig.findUnique({ where: { key: 'familyFeedRetentionDays' } });
        const days = Math.max(1, parseInt(cfg?.value ?? '5', 10) || 5);
        const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const { count } = await this.prisma.familyFeedEvent.deleteMany({
            where: { createdAt: { lt: cutoff } },
        });
        if (count > 0)
            this.logger.log(`Pruned ${count} family feed events older than ${days} days`);
    }
    buildReactions(raw, callerUserId) {
        const map = new Map();
        for (const r of raw) {
            if (!map.has(r.emoji))
                map.set(r.emoji, []);
            map.get(r.emoji).push(r.userId);
        }
        const reactions = Array.from(map.entries()).map(([emoji, userIds]) => ({
            emoji,
            count: userIds.length,
            userIds,
        }));
        const myReaction = raw.find((r) => r.userId === callerUserId)?.emoji ?? null;
        return { reactions, myReaction };
    }
};
exports.FamilyFeedService = FamilyFeedService;
__decorate([
    (0, schedule_1.Cron)('0 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], FamilyFeedService.prototype, "pruneOldEvents", null);
exports.FamilyFeedService = FamilyFeedService = FamilyFeedService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], FamilyFeedService);
//# sourceMappingURL=family-feed.service.js.map