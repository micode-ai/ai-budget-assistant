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
exports.MerchantRulesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const expense_cache_util_1 = require("../expenses/expense-cache.util");
let MerchantRulesService = class MerchantRulesService {
    constructor(prisma, cacheService) {
        this.prisma = prisma;
        this.cacheService = cacheService;
    }
    async upsertRule(accountId, merchantNormalized, categoryId) {
        await this.prisma.merchantCategoryRule.upsert({
            where: { accountId_merchantNormalized: { accountId, merchantNormalized } },
            create: { accountId, merchantNormalized, categoryId },
            update: { categoryId },
        });
    }
    async getRulesMap(accountId) {
        const rules = await this.prisma.merchantCategoryRule.findMany({
            where: { accountId },
            select: { merchantNormalized: true, categoryId: true },
        });
        return new Map(rules.map((r) => [r.merchantNormalized, r.categoryId]));
    }
    async listRules(accountId) {
        const rules = await this.prisma.merchantCategoryRule.findMany({
            where: { accountId },
            include: { category: { select: { name: true, icon: true } } },
            orderBy: { merchantNormalized: 'asc' },
        });
        return rules.map((r) => ({
            id: r.id,
            merchantNormalized: r.merchantNormalized,
            categoryId: r.categoryId,
            categoryName: r.category.name,
            categoryIcon: r.category.icon ?? null,
            createdAt: r.createdAt.toISOString(),
            updatedAt: r.updatedAt.toISOString(),
        }));
    }
    async deleteRule(accountId, id) {
        await this.getOwnedRule(accountId, id);
        await this.prisma.merchantCategoryRule.delete({ where: { id } });
    }
    async getOwnedRule(accountId, id) {
        const rule = await this.prisma.merchantCategoryRule.findUnique({
            where: { id },
            select: {
                id: true,
                accountId: true,
                merchantNormalized: true,
                categoryId: true,
                category: { select: { name: true } },
            },
        });
        if (!rule || rule.accountId !== accountId)
            throw new common_1.NotFoundException('Rule not found');
        return rule;
    }
    async previewReapply(accountId, ruleId) {
        const rule = await this.getOwnedRule(accountId, ruleId);
        const expenses = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                isPlanned: false,
                isSplitReceivable: false,
                isDebt: false,
                encryptedPayload: null,
                merchant: { equals: rule.merchantNormalized, mode: 'insensitive' },
                categoryId: { not: null },
            },
            select: { categoryId: true, category: { select: { name: true } } },
        });
        const groupsByCategoryId = new Map();
        for (const expense of expenses) {
            if (!expense.categoryId || expense.categoryId === rule.categoryId)
                continue;
            const existing = groupsByCategoryId.get(expense.categoryId);
            if (existing) {
                existing.count += 1;
            }
            else {
                groupsByCategoryId.set(expense.categoryId, {
                    categoryId: expense.categoryId,
                    categoryName: expense.category?.name ?? '',
                    count: 1,
                });
            }
        }
        const groups = Array.from(groupsByCategoryId.values()).sort((a, b) => b.count - a.count);
        const totalCount = groups.reduce((sum, g) => sum + g.count, 0);
        return {
            ruleId: rule.id,
            merchantNormalized: rule.merchantNormalized,
            targetCategoryId: rule.categoryId,
            targetCategoryName: rule.category.name,
            totalCount,
            groups,
        };
    }
    async reapply(accountId, ruleId, categoryIds) {
        const rule = await this.getOwnedRule(accountId, ruleId);
        const allowed = new Set(categoryIds);
        allowed.delete(rule.categoryId);
        if (allowed.size === 0)
            return { updated: 0 };
        const rows = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                isPlanned: false,
                isSplitReceivable: false,
                isDebt: false,
                encryptedPayload: null,
                merchant: { equals: rule.merchantNormalized, mode: 'insensitive' },
                categoryId: { in: [...allowed] },
            },
            select: { id: true },
        });
        if (rows.length === 0)
            return { updated: 0 };
        const ids = rows.map((r) => r.id);
        await this.prisma.expense.updateMany({
            where: { id: { in: ids } },
            data: { categoryId: rule.categoryId, updatedAt: new Date() },
        });
        await (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cacheService, accountId);
        return { updated: ids.length };
    }
};
exports.MerchantRulesService = MerchantRulesService;
exports.MerchantRulesService = MerchantRulesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], MerchantRulesService);
//# sourceMappingURL=merchant-rules.service.js.map