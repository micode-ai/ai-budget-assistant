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
var UsageTrackingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsageTrackingService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const subscriptions_service_1 = require("./subscriptions.service");
const AI_REQUEST_LIMITS = {
    free: 50,
    pro: 300,
    business: Infinity,
};
const TRIAL_REQUEST_LIMITS = {
    free: 50,
    pro: 300,
    business: Infinity,
};
const MEMBER_LIMITS = {
    free: 1,
    pro: 5,
    business: Infinity,
};
let UsageTrackingService = UsageTrackingService_1 = class UsageTrackingService {
    constructor(prisma, subscriptions) {
        this.prisma = prisma;
        this.subscriptions = subscriptions;
        this.logger = new common_1.Logger(UsageTrackingService_1.name);
    }
    async getUsageStats(userId) {
        const sub = await this.subscriptions.getOrCreateSubscription(userId);
        await this.resetUsageIfNeeded(sub);
        const tierLimit = sub.status === 'trialing'
            ? TRIAL_REQUEST_LIMITS[sub.tier]
            : AI_REQUEST_LIMITS[sub.tier];
        const refreshedSub = await this.prisma.subscription.findUnique({
            where: { userId },
        });
        const limit = (refreshedSub?.customAiLimit ?? tierLimit) + (refreshedSub?.bonusAiRequests ?? 0);
        const used = refreshedSub?.aiRequestsUsed ?? 0;
        return {
            tier: sub.tier,
            aiRequestsUsed: used,
            aiRequestsLimit: limit === Infinity ? -1 : limit,
            resetAt: refreshedSub?.aiRequestsResetAt?.toISOString(),
            percentUsed: limit === Infinity ? 0 : Math.round((used / limit) * 100),
            isTrialing: sub.status === 'trialing',
            bonusAiRequests: refreshedSub?.bonusAiRequests ?? 0,
        };
    }
    async getUsageDetails(userId, month, year) {
        const periodStart = new Date(year, month - 1, 1);
        const periodEnd = new Date(year, month, 0, 23, 59, 59, 999);
        const logs = await this.prisma.usageLog.findMany({
            where: {
                userId,
                createdAt: { gte: periodStart, lte: periodEnd },
            },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                featureType: true,
                costUnits: true,
                createdAt: true,
            },
        });
        const byFeature = {};
        for (const log of logs) {
            if (!byFeature[log.featureType]) {
                byFeature[log.featureType] = { count: 0, totalCost: 0 };
            }
            byFeature[log.featureType].count++;
            byFeature[log.featureType].totalCost += log.costUnits;
        }
        const summary = Object.entries(byFeature).map(([feature, data]) => ({
            feature,
            count: data.count,
            totalCost: data.totalCost,
        })).sort((a, b) => b.totalCost - a.totalCost);
        return {
            month,
            year,
            totalCost: logs.reduce((sum, l) => sum + l.costUnits, 0),
            totalRequests: logs.length,
            summary,
            logs: logs.map((l) => ({
                id: l.id,
                feature: l.featureType,
                cost: l.costUnits,
                date: l.createdAt.toISOString(),
            })),
        };
    }
    async trackAiUsage(userId, featureType, costUnits, accountId) {
        const sub = await this.subscriptions.getOrCreateSubscription(userId);
        if (sub.tier === 'business' && sub.status !== 'trialing') {
            await this.logUsage(sub.id, userId, featureType, costUnits, accountId);
            return;
        }
        await this.resetUsageIfNeeded(sub);
        const current = await this.prisma.subscription.findUniqueOrThrow({
            where: { userId },
        });
        const tierLimit = current.status === 'trialing'
            ? TRIAL_REQUEST_LIMITS[current.tier]
            : AI_REQUEST_LIMITS[current.tier];
        const limit = (current.customAiLimit ?? tierLimit) + (current.bonusAiRequests ?? 0);
        if (current.aiRequestsUsed + costUnits > limit) {
            throw new common_1.ForbiddenException(`AI request limit reached (${limit} per month). Upgrade your subscription for more AI features.`);
        }
        await this.prisma.$transaction([
            this.prisma.subscription.update({
                where: { userId },
                data: { aiRequestsUsed: { increment: costUnits } },
            }),
            this.prisma.usageLog.create({
                data: {
                    userId,
                    subscriptionId: current.id,
                    featureType,
                    costUnits,
                    accountId,
                },
            }),
        ]);
    }
    async refundAiUsage(userId, featureType, costUnits, accountId) {
        const sub = await this.subscriptions.getOrCreateSubscription(userId);
        const refund = Math.min(costUnits, Math.max(0, sub.aiRequestsUsed ?? 0));
        if (refund <= 0)
            return;
        await this.prisma.$transaction([
            this.prisma.subscription.update({
                where: { userId },
                data: { aiRequestsUsed: { decrement: refund } },
            }),
            this.prisma.usageLog.create({
                data: { userId, subscriptionId: sub.id, featureType, costUnits: -refund, accountId },
            }),
        ]);
    }
    async checkMemberLimit(userId, accountId) {
        const sub = await this.subscriptions.getOrCreateSubscription(userId);
        const memberCount = await this.prisma.accountMember.count({
            where: { accountId },
        });
        const limit = MEMBER_LIMITS[sub.tier];
        if (memberCount >= limit) {
            throw new common_1.ForbiddenException(`Member limit reached (${limit}). Upgrade your subscription to invite more members.`);
        }
    }
    async resetUsageIfNeeded(sub) {
        const now = new Date();
        if (now > sub.aiRequestsResetAt) {
            const nextReset = new Date(now.getFullYear(), now.getMonth() + 1, 1);
            await this.prisma.subscription.update({
                where: { id: sub.id },
                data: {
                    aiRequestsUsed: 0,
                    leafletPagesUsed: 0,
                    aiRequestsResetAt: nextReset,
                },
            });
        }
    }
    async logUsage(subscriptionId, userId, featureType, costUnits, accountId) {
        await this.prisma.usageLog.create({
            data: {
                userId,
                subscriptionId,
                featureType,
                costUnits,
                accountId,
            },
        });
    }
    async recordAdditionalUsage(userId, featureType, costUnits, accountId) {
        try {
            const sub = await this.subscriptions.getOrCreateSubscription(userId);
            await this.logUsage(sub.id, userId, featureType, costUnits, accountId);
        }
        catch (error) {
            this.logger.warn(`recordAdditionalUsage failed for ${featureType}: ${error}`);
        }
    }
    async logUsageWithoutLimit(userId, featureType, costUnits) {
        const sub = await this.subscriptions.getOrCreateSubscription(userId);
        await this.logUsage(sub.id, userId, featureType, costUnits);
    }
};
exports.UsageTrackingService = UsageTrackingService;
exports.UsageTrackingService = UsageTrackingService = UsageTrackingService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        subscriptions_service_1.SubscriptionsService])
], UsageTrackingService);
//# sourceMappingURL=usage-tracking.service.js.map