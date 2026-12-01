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
exports.RecentlyDeletedService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const expense_cache_util_1 = require("../expenses/expense-cache.util");
const recently_deleted_constants_1 = require("./recently-deleted.constants");
let RecentlyDeletedService = class RecentlyDeletedService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
    }
    async list(accountId, limit = 100) {
        const since = (0, recently_deleted_constants_1.retentionCutoff)();
        const take = Math.min(Math.max(limit, 1), 200);
        const where = { accountId, isDeleted: true, updatedAt: { gte: since } };
        const [expenses, incomes] = await Promise.all([
            this.prisma.expense.findMany({
                where,
                orderBy: { updatedAt: 'desc' },
                take,
                select: {
                    id: true, clientId: true, amount: true, currencyCode: true, description: true,
                    merchant: true, date: true, categoryId: true, isDebt: true, isDebtRepayment: true,
                    isSplitReceivable: true, encryptedPayload: true, updatedAt: true,
                },
            }),
            this.prisma.income.findMany({
                where,
                orderBy: { updatedAt: 'desc' },
                take,
                select: {
                    id: true, clientId: true, amount: true, currencyCode: true, description: true,
                    date: true, categoryId: true, isDebt: true, isDebtRepayment: true,
                    encryptedPayload: true, updatedAt: true,
                },
            }),
        ]);
        const rows = [
            ...expenses.map(e => ({ entityType: 'expense', ...e, deletedAt: e.updatedAt })),
            ...incomes.map(i => ({ entityType: 'income', ...i, deletedAt: i.updatedAt })),
        ]
            .sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime())
            .slice(0, take);
        return { data: rows, retentionDays: recently_deleted_constants_1.RECENTLY_DELETED_RETENTION_DAYS };
    }
    async restore(accountId, items) {
        const result = { restored: [], skipped: [] };
        const since = (0, recently_deleted_constants_1.retentionCutoff)();
        for (const item of items) {
            const reason = await this.restoreOne(accountId, item, since);
            if (reason)
                result.skipped.push({ entityType: item.entityType, id: item.id, reason });
            else
                result.restored.push({ entityType: item.entityType, id: item.id });
        }
        if (result.restored.length > 0)
            await (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cache, accountId);
        return result;
    }
    async restoreOne(accountId, item, since) {
        const where = { accountId, isDeleted: true, OR: [{ id: item.id }, { clientId: item.id }] };
        if (item.entityType === 'expense') {
            const row = await this.prisma.expense.findFirst({
                where,
                select: { id: true, updatedAt: true, relatedDebtIncomeId: true },
            });
            if (!row)
                return 'not_found';
            if (row.updatedAt < since)
                return 'expired';
            if (row.relatedDebtIncomeId) {
                const debt = await this.prisma.income.findFirst({
                    where: { accountId, id: row.relatedDebtIncomeId, isDeleted: true },
                    select: { id: true },
                });
                if (debt)
                    return 'debt_deleted';
            }
            await this.prisma.expense.update({
                where: { id: row.id },
                data: { isDeleted: false, syncVersion: { increment: 1 } },
            });
            return null;
        }
        const row = await this.prisma.income.findFirst({
            where,
            select: { id: true, updatedAt: true, relatedDebtExpenseId: true },
        });
        if (!row)
            return 'not_found';
        if (row.updatedAt < since)
            return 'expired';
        const transfer = await this.prisma.accountTransfer.findFirst({
            where: { linkedIncomeId: row.id, isDeleted: true },
            select: { id: true },
        });
        if (transfer)
            return 'transfer_deleted';
        if (row.relatedDebtExpenseId) {
            const debt = await this.prisma.expense.findFirst({
                where: { accountId, id: row.relatedDebtExpenseId, isDeleted: true },
                select: { id: true },
            });
            if (debt)
                return 'debt_deleted';
        }
        await this.prisma.income.update({
            where: { id: row.id },
            data: { isDeleted: false, syncVersion: { increment: 1 } },
        });
        return null;
    }
};
exports.RecentlyDeletedService = RecentlyDeletedService;
exports.RecentlyDeletedService = RecentlyDeletedService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], RecentlyDeletedService);
//# sourceMappingURL=recently-deleted.service.js.map