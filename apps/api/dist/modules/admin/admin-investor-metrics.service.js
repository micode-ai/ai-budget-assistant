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
exports.AdminInvestorMetricsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const admin_analytics_service_1 = require("./admin-analytics.service");
const admin_metrics_util_1 = require("./admin-metrics.util");
const admin_comped_util_1 = require("./admin-comped.util");
const DAY_MS = 24 * 60 * 60 * 1000;
let AdminInvestorMetricsService = class AdminInvestorMetricsService {
    constructor(prisma, cacheService) {
        this.prisma = prisma;
        this.cacheService = cacheService;
    }
    async getInvestorMetrics(params) {
        const key = `admin:investor-metrics:${params.months}:${params.weeks}:${params.activationDays}`;
        const cached = await this.cacheService.get(key);
        if (cached)
            return cached;
        const now = new Date();
        const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        const lookbackStart = new Date(now.getTime() - Math.max((params.weeks + 4) * 7, 90 + params.activationDays) * DAY_MS);
        const [totalUsers, totalAccounts, totalTransactions, users, expenses, incomes, subs, usageLogs,] = await Promise.all([
            this.prisma.user.count(),
            this.prisma.account.count(),
            Promise.all([
                this.prisma.expense.count({ where: { isDeleted: false } }),
                this.prisma.income.count({ where: { isDeleted: false } }),
            ]).then(([e, i]) => e + i),
            this.prisma.user.findMany({ select: { id: true, createdAt: true, language: true } }),
            this.prisma.expense.findMany({
                where: { isDeleted: false, createdAt: { gte: lookbackStart } },
                select: { userId: true, createdAt: true },
            }),
            this.prisma.income.findMany({
                where: { isDeleted: false, createdAt: { gte: lookbackStart } },
                select: { userId: true, createdAt: true },
            }),
            this.prisma.subscription.findMany({
                select: {
                    userId: true, tier: true, status: true, stripeSubscriptionId: true,
                    currentPeriodStart: true, currentPeriodEnd: true,
                    trialStart: true, trialEnd: true, canceledAt: true,
                    user: { select: { language: true, currencyCode: true } },
                },
            }),
            this.prisma.usageLog.findMany({
                where: { createdAt: { gte: monthStart } },
                select: { featureType: true },
            }),
        ]);
        const signups = users.map((u) => ({ userId: u.id, createdAt: u.createdAt }));
        const activity = [
            ...expenses.map((e) => ({ userId: e.userId, createdAt: e.createdAt })),
            ...incomes.map((i) => ({ userId: i.userId, createdAt: i.createdAt })),
        ];
        const langById = new Map(users.map((u) => [u.id, u.language]));
        const monetization = this.buildMonetization(subs, usageLogs, totalUsers, activity, now, monthStart);
        const segment = (which) => {
            const inSeg = (lang) => (which === 'pl' ? lang === 'pl' : lang !== 'pl');
            const segSignups = signups.filter((s) => inSeg(langById.get(s.userId)));
            const segUserIds = new Set(segSignups.map((s) => s.userId));
            const segActivity = activity.filter((a) => segUserIds.has(a.userId));
            const segActive = (0, admin_metrics_util_1.buildActiveDays)(segActivity);
            const ret = (0, admin_metrics_util_1.computeWeeklyRetention)(segSignups, segActive, params.weeks, now);
            const act = (0, admin_metrics_util_1.computeActivation)(segSignups, segActive, params.activationDays, now);
            const segPaid = (0, admin_metrics_util_1.toMrrRows)(subs.filter((s) => inSeg(s.user?.language)), admin_comped_util_1.isStripePaidSub);
            const segMrr = (0, admin_metrics_util_1.normalizeMrr)(segPaid).mrrUsd;
            return {
                segment: which,
                users: segSignups.length,
                retentionHeadline: ret.headline,
                activationRate: act.activationRate,
                freeToPaidConversion: segSignups.length > 0 ? segPaid.length / segSignups.length : 0,
                mrrUsd: Math.round(segMrr * 100) / 100,
            };
        };
        const active = (0, admin_metrics_util_1.buildActiveDays)(activity);
        const response = {
            generatedAt: now.toISOString(),
            params,
            retention: (0, admin_metrics_util_1.computeWeeklyRetention)(signups, active, params.weeks, now),
            activation: (0, admin_metrics_util_1.computeActivation)(signups, active, params.activationDays, now),
            engagement: (0, admin_metrics_util_1.computeEngagement)(active, now),
            growth: (0, admin_metrics_util_1.computeGrowth)(signups, params.months, now),
            monetization,
            segments: [segment('pl'), segment('other')],
            scale: { totalUsers, totalAccounts, totalTransactions },
        };
        await this.cacheService.set(key, response, 3600);
        return response;
    }
    buildMonetization(subs, usageLogs, totalUsers, activity, now, monthStart) {
        const paid = (0, admin_metrics_util_1.toMrrRows)(subs, admin_comped_util_1.isStripePaidSub);
        const { mrrUsd, approximate, payingUsers } = (0, admin_metrics_util_1.normalizeMrr)(paid);
        const trialingUsers = subs.filter((s) => s.status === 'trialing').length;
        const comped = (0, admin_metrics_util_1.toMrrRows)(subs, admin_comped_util_1.isComplimentarySub);
        const compedMrr = (0, admin_metrics_util_1.normalizeMrr)(comped);
        const mau = (0, admin_metrics_util_1.computeEngagement)((0, admin_metrics_util_1.buildActiveDays)(activity), now).mau;
        const aiCogsUsd = Math.round(usageLogs.reduce((sum, l) => sum + (0, admin_analytics_service_1.estimateCost)(l.featureType, 1), 0) * 10000) / 10000;
        const endedTrialFlags = subs
            .filter((s) => s.trialEnd && s.trialEnd.getTime() < now.getTime())
            .map((s) => (0, admin_comped_util_1.isStripePaidSub)(s));
        const trialToPaidConversion = (0, admin_metrics_util_1.computeTrialConversion)(endedTrialFlags);
        const churnedCount = subs.filter((s) => s.status === 'canceled' && s.canceledAt && s.canceledAt.getTime() >= monthStart.getTime()).length;
        const churn = (0, admin_metrics_util_1.computeChurn)({ payingNow: payingUsers, churnedCount, mrrNow: mrrUsd });
        return {
            mrrUsd: Math.round(mrrUsd * 100) / 100, mrrApproximate: approximate, payingUsers, trialingUsers,
            compedUsers: compedMrr.payingUsers,
            compedMrrUsd: Math.round(compedMrr.mrrUsd * 100) / 100,
            arpuUsd: mau > 0 ? Math.round((mrrUsd / mau) * 100) / 100 : 0,
            arppuUsd: payingUsers > 0 ? Math.round((mrrUsd / payingUsers) * 100) / 100 : 0,
            freeToPaidConversion: totalUsers > 0 ? payingUsers / totalUsers : 0,
            trialToPaidConversion,
            logoChurnMonthly: churn.logoChurnMonthly,
            revenueChurnMonthly: churn.revenueChurnMonthly,
            aiCogsUsd,
            grossMargin: mrrUsd > 0 ? (mrrUsd - aiCogsUsd) / mrrUsd : null,
        };
    }
};
exports.AdminInvestorMetricsService = AdminInvestorMetricsService;
exports.AdminInvestorMetricsService = AdminInvestorMetricsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], AdminInvestorMetricsService);
//# sourceMappingURL=admin-investor-metrics.service.js.map