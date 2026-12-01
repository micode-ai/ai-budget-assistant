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
exports.AdminService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const group_ownership_service_1 = require("../groups/group-ownership.service");
const admin_analytics_service_1 = require("./admin-analytics.service");
const admin_comped_util_1 = require("./admin-comped.util");
let AdminService = class AdminService {
    constructor(prisma, cacheService, groupOwnership) {
        this.prisma = prisma;
        this.cacheService = cacheService;
        this.groupOwnership = groupOwnership;
    }
    async logAction(adminId, action, targetType, targetId, details, ipAddress) {
        await this.prisma.adminAuditLog.create({
            data: {
                adminId, action, targetType, targetId, ipAddress,
                details: details ? details : client_1.Prisma.JsonNull,
            },
        });
    }
    async getAuditLog(params) {
        const { page, limit, action, adminId, targetType } = params;
        const skip = (page - 1) * limit;
        const where = {};
        if (action)
            where.action = { contains: action };
        if (adminId)
            where.adminId = adminId;
        if (targetType)
            where.targetType = targetType;
        const [data, total] = await Promise.all([
            this.prisma.adminAuditLog.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
                include: { admin: { select: { name: true, email: true } } },
            }),
            this.prisma.adminAuditLog.count({ where }),
        ]);
        return {
            data: data.map((d) => ({
                id: d.id,
                adminId: d.adminId,
                adminName: d.admin?.name ?? 'Deleted admin',
                adminEmail: d.admin?.email ?? '',
                action: d.action,
                targetType: d.targetType,
                targetId: d.targetId,
                details: d.details,
                ipAddress: d.ipAddress,
                createdAt: d.createdAt.toISOString(),
            })),
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    }
    async getUsers(params) {
        const { page, limit, search, tier, billing, isActive, sortBy = 'lastSyncAt' } = params;
        const order = params.order === 'asc' ? 'asc' : 'desc';
        const skip = (page - 1) * limit;
        const where = {};
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
            ];
        }
        if (isActive !== undefined)
            where.isActive = isActive === 'true';
        const subFilter = {};
        if (tier)
            subFilter.tier = tier;
        if (billing === 'paying')
            Object.assign(subFilter, admin_comped_util_1.PAID_SUB_WHERE, tier ? { tier } : {});
        if (billing === 'comped')
            Object.assign(subFilter, admin_comped_util_1.COMPED_SUB_WHERE, tier ? { tier } : {});
        if (Object.keys(subFilter).length > 0)
            where.subscription = subFilter;
        const allowedSortFields = ['name', 'email', 'createdAt', 'lastSyncAt'];
        const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'lastSyncAt';
        const orderBy = [
            sortField === 'lastSyncAt'
                ? { lastSyncAt: { sort: order, nulls: 'last' } }
                : { [sortField]: order },
            { id: 'asc' },
        ];
        const [users, total] = await Promise.all([
            this.prisma.user.findMany({
                where,
                orderBy,
                skip,
                take: limit,
                select: {
                    id: true,
                    email: true,
                    name: true,
                    isActive: true,
                    currencyCode: true,
                    language: true,
                    createdAt: true,
                    lastSyncAt: true,
                    appVersion: true,
                    appPlatform: true,
                    subscription: {
                        select: { tier: true, status: true, aiRequestsUsed: true, stripeSubscriptionId: true },
                    },
                    _count: { select: { expenses: { where: { isDeleted: false } } } },
                },
            }),
            this.prisma.user.count({ where }),
        ]);
        const data = users.map(({ subscription, _count, ...user }) => ({
            ...user,
            expenseCount: _count?.expenses ?? 0,
            subscription: subscription
                ? {
                    tier: subscription.tier,
                    status: subscription.status,
                    aiRequestsUsed: subscription.aiRequestsUsed,
                }
                : null,
            isComplimentary: (0, admin_comped_util_1.isComplimentarySub)(subscription),
        }));
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }
    async getUserDetail(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                name: true,
                isActive: true,
                currencyCode: true,
                timezone: true,
                language: true,
                createdAt: true,
                lastSyncAt: true,
                pushToken: true,
                weeklyEmailEnabled: true,
                monthlyDigestEnabled: true,
                aiResponseMode: true,
                aiModel: true,
                subscription: true,
                accountMembers: {
                    select: {
                        role: true,
                        account: { select: { id: true, name: true, type: true, currencyCode: true, isActive: true, tripStatus: true } },
                    },
                },
            },
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        const now = new Date();
        const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        const usageGroups = await this.prisma.usageLog.groupBy({
            by: ['featureType'],
            where: { userId, createdAt: { gte: periodStart, lte: periodEnd } },
            _sum: { costUnits: true },
            _count: { id: true },
        });
        let totalCostUnits = 0;
        let totalEstimatedCostUsd = 0;
        let totalRequests = 0;
        const byFeature = [];
        for (const g of usageGroups) {
            const cost = g._sum.costUnits ?? 0;
            const count = g._count.id;
            const featureCostUsd = (0, admin_analytics_service_1.estimateCost)(g.featureType, count);
            totalCostUnits += cost;
            totalEstimatedCostUsd += featureCostUsd;
            totalRequests += count;
            byFeature.push({ featureType: g.featureType, costUnits: cost, estimatedCostUsd: featureCostUsd, count });
        }
        const [recentExpenses, recentIncomes] = await Promise.all([
            this.prisma.expense.findMany({
                where: { userId, isDeleted: false },
                orderBy: { date: 'desc' },
                take: 20,
                select: {
                    id: true,
                    amount: true,
                    currencyCode: true,
                    description: true,
                    date: true,
                    source: true,
                    category: { select: { name: true } },
                },
            }),
            this.prisma.income.findMany({
                where: { userId, isDeleted: false },
                orderBy: { date: 'desc' },
                take: 20,
                select: { id: true, amount: true, currencyCode: true, description: true, date: true },
            }),
        ]);
        return {
            ...user,
            isComplimentary: (0, admin_comped_util_1.isComplimentarySub)(user.subscription),
            accounts: user.accountMembers.map((m) => ({
                id: m.account.id,
                name: m.account.name,
                type: m.account.type,
                role: m.role,
                currencyCode: m.account.currencyCode,
                isActive: m.account.isActive,
                tripStatus: m.account.tripStatus ?? null,
            })),
            accountMembers: undefined,
            aiUsage: {
                userId,
                userName: user.name,
                userEmail: user.email,
                tier: (user.subscription?.tier ?? 'free'),
                totalCostUnits,
                estimatedCostUsd: Math.round(totalEstimatedCostUsd * 10000) / 10000,
                requestCount: totalRequests,
                byFeature,
            },
            recentExpenses: recentExpenses.map((e) => ({
                id: e.id,
                amount: Number(e.amount),
                currencyCode: e.currencyCode,
                description: e.description,
                categoryName: e.category?.name ?? null,
                date: e.date.toISOString(),
                source: e.source,
            })),
            recentIncomes: recentIncomes.map((i) => ({
                id: i.id,
                amount: Number(i.amount),
                currencyCode: i.currencyCode,
                description: i.description,
                date: i.date.toISOString(),
            })),
        };
    }
    async updateUser(userId, data) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        return this.prisma.user.update({
            where: { id: userId },
            data,
            select: { id: true, name: true, email: true, isActive: true, language: true },
        });
    }
    async changeSubscriptionTier(userId, tier) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { subscription: true } });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        if (!user.subscription) {
            return this.prisma.subscription.create({
                data: { userId, tier, status: 'active', aiRequestsUsed: 0 },
            });
        }
        return this.prisma.subscription.update({
            where: { id: user.subscription.id },
            data: { tier, status: 'active' },
        });
    }
    async setCustomAiLimit(userId, customAiLimit) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { subscription: true } });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        if (!user.subscription)
            throw new common_1.NotFoundException('User has no subscription');
        return this.prisma.subscription.update({
            where: { id: user.subscription.id },
            data: { customAiLimit },
        });
    }
    async deactivateUser(userId) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        return this.groupOwnership.leavePlatform(userId, { anonymize: false }, (tx) => tx.user.update({
            where: { id: userId },
            data: { isActive: false },
            select: { id: true, name: true, email: true, isActive: true },
        }));
    }
    async deleteUser(userId, adminId, ipAddress = null) {
        if (userId === adminId)
            throw new common_1.BadRequestException('Cannot delete your own account');
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, name: true, email: true },
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        await this.logAction(adminId, 'user.delete', 'user', userId, { userName: user.name, userEmail: user.email }, ipAddress);
        await this.groupOwnership.leavePlatform(userId, { anonymize: true }, (tx) => tx.user.delete({ where: { id: userId } }));
        return { id: user.id, email: user.email, name: user.name, deleted: true };
    }
    async getAllConfig() {
        const rows = await this.prisma.systemConfig.findMany();
        return Object.fromEntries(rows.map((r) => [r.key, r.value]));
    }
    async setConfig(key, value) {
        await this.prisma.systemConfig.upsert({
            where: { key },
            create: { key, value },
            update: { value },
        });
    }
    async getSystemHealth() {
        let dbStatus = 'ok';
        try {
            await this.prisma.$queryRaw `SELECT 1`;
        }
        catch {
            dbStatus = 'error';
        }
        let redisStatus = 'ok';
        try {
            await this.cacheService.ping();
        }
        catch {
            redisStatus = 'error';
        }
        return {
            api: 'ok',
            database: dbStatus,
            redis: redisStatus,
            uptime: process.uptime(),
            memoryUsage: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        };
    }
};
exports.AdminService = AdminService;
exports.AdminService = AdminService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        group_ownership_service_1.GroupOwnershipService])
], AdminService);
//# sourceMappingURL=admin.service.js.map