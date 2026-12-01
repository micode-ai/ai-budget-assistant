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
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeafletBudgetService = exports.LEAFLET_PAGE_LIMITS = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const subscriptions_service_1 = require("../subscriptions/subscriptions.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
function envInt(name, fallback) {
    const n = Number.parseInt(process.env[name] ?? '', 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
}
exports.LEAFLET_PAGE_LIMITS = {
    free: envInt('LEAFLET_PAGES_FREE', 20),
    pro: envInt('LEAFLET_PAGES_PRO', 200),
    business: envInt('LEAFLET_PAGES_BUSINESS', 500),
};
let LeafletBudgetService = class LeafletBudgetService {
    constructor(prisma, subscriptions, usage) {
        this.prisma = prisma;
        this.subscriptions = subscriptions;
        this.usage = usage;
    }
    limitFor(tier) {
        return exports.LEAFLET_PAGE_LIMITS[tier] ?? exports.LEAFLET_PAGE_LIMITS.free;
    }
    async fresh(userId) {
        const sub = await this.subscriptions.getOrCreateSubscription(userId);
        await this.usage.resetUsageIfNeeded(sub);
        return this.prisma.subscription.findUniqueOrThrow({ where: { userId } });
    }
    async consume(userId, accountId, pages = 1) {
        const sub = await this.fresh(userId);
        const limit = this.limitFor(sub.tier);
        const { count } = await this.prisma.subscription.updateMany({
            where: { userId, leafletPagesUsed: { lte: limit - pages } },
            data: { leafletPagesUsed: { increment: pages } },
        });
        if (count === 0) {
            throw new common_1.ForbiddenException({
                message: `Leaflet page limit reached (${limit} per month).`,
                code: 'LEAFLET_LIMIT',
            });
        }
        await this.usage.recordAdditionalUsage(userId, 'leaflet', pages, accountId ?? undefined);
    }
    async refund(userId, pages = 1) {
        const sub = await this.prisma.subscription.findUniqueOrThrow({ where: { userId } });
        const amount = Math.min(pages, Math.max(0, sub.leafletPagesUsed ?? 0));
        if (amount <= 0)
            return;
        await this.prisma.subscription.updateMany({
            where: { userId, leafletPagesUsed: { gte: amount } },
            data: { leafletPagesUsed: { decrement: amount } },
        });
    }
    async get(userId) {
        const sub = await this.fresh(userId);
        return {
            used: sub.leafletPagesUsed ?? 0,
            limit: this.limitFor(sub.tier),
            resetAt: sub.aiRequestsResetAt.toISOString(),
        };
    }
};
exports.LeafletBudgetService = LeafletBudgetService;
exports.LeafletBudgetService = LeafletBudgetService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        subscriptions_service_1.SubscriptionsService,
        usage_tracking_service_1.UsageTrackingService])
], LeafletBudgetService);
//# sourceMappingURL=leaflet-budget.service.js.map