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
var AnomalyService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnomalyService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const anomaly_detectors_service_1 = require("./anomaly-detectors.service");
const anomaly_helpers_util_1 = require("./anomaly-helpers.util");
const category_attribution_1 = require("../../common/utils/category-attribution");
const SPLITS_INCLUDE = {
    categorySplits: { where: { isDeleted: false }, select: { categoryId: true, amount: true } },
};
function spikeCategories(expense) {
    const ids = (0, category_attribution_1.attributeToCategories)(expense).map((a) => a.categoryId).filter((id) => !!id);
    return Array.from(new Set(ids));
}
let AnomalyService = AnomalyService_1 = class AnomalyService {
    constructor(prisma, detectors) {
        this.prisma = prisma;
        this.detectors = detectors;
        this.logger = new common_1.Logger(AnomalyService_1.name);
    }
    async checkExpense(accountId, userId, expenseId) {
        try {
            const expense = await this.prisma.expense.findFirst({
                where: { id: expenseId, accountId, isDeleted: false },
                include: SPLITS_INCLUDE,
            });
            if (!expense)
                return;
            await this.detectors.detectDuplicateCharge(accountId, userId, expense);
            await this.detectors.detectPriceIncrease(accountId, userId, expense);
            await this.detectors.detectRecurringSuggestion(accountId, userId, expense);
            for (const categoryId of spikeCategories(expense)) {
                await this.detectors.detectCategorySpike(accountId, userId, categoryId, expense.currencyCode);
            }
            await this.detectors.detectPossibleMerge(accountId, userId, expense);
            await this.detectors.detectPriceOvercharge(accountId, userId, expense);
        }
        catch (error) {
            this.logger.error(`checkExpense failed: ${error}`);
        }
    }
    async checkExpenseBatch(accountId, userId, expenseIds) {
        try {
            if (expenseIds.length === 0)
                return;
            const expenses = await this.prisma.expense.findMany({
                where: { id: { in: expenseIds }, accountId, isDeleted: false },
                include: SPLITS_INCLUDE,
            });
            for (const expense of expenses) {
                await this.detectors.detectPriceIncrease(accountId, userId, expense);
                await this.detectors.detectRecurringSuggestion(accountId, userId, expense);
            }
            await this.runCategorySpikes(accountId, userId, expenses);
        }
        catch (error) {
            this.logger.error(`checkExpenseBatch failed: ${error}`);
        }
    }
    async checkCategorySpikes(accountId, userId, expenseIds) {
        try {
            if (expenseIds.length === 0)
                return;
            const expenses = await this.prisma.expense.findMany({
                where: { id: { in: expenseIds }, accountId, isDeleted: false },
                include: SPLITS_INCLUDE,
            });
            await this.runCategorySpikes(accountId, userId, expenses);
        }
        catch (error) {
            this.logger.error(`checkCategorySpikes failed: ${error}`);
        }
    }
    async runCategorySpikes(accountId, userId, expenses) {
        const categoryCurrencies = new Map();
        for (const expense of expenses) {
            for (const categoryId of spikeCategories(expense)) {
                categoryCurrencies.set(`${categoryId}:${expense.currencyCode}`, { categoryId, currencyCode: expense.currencyCode });
            }
        }
        for (const { categoryId, currencyCode } of categoryCurrencies.values()) {
            await this.detectors.detectCategorySpike(accountId, userId, categoryId, currencyCode);
        }
    }
    async findAll(accountId, unreadOnly) {
        const [alerts, unreadCount] = await Promise.all([
            this.prisma.anomalyAlert.findMany({
                where: { accountId, dismissedAt: null, ...(unreadOnly ? { readAt: null } : {}) },
                orderBy: { createdAt: 'desc' },
                take: 50,
                select: {
                    id: true,
                    accountId: true,
                    userId: true,
                    type: true,
                    params: true,
                    expenseId: true,
                    categoryId: true,
                    readAt: true,
                    dismissedAt: true,
                    createdAt: true,
                },
            }),
            this.prisma.anomalyAlert.count({
                where: { accountId, dismissedAt: null, readAt: null },
            }),
        ]);
        return { alerts, unreadCount };
    }
    async getPriceCheckSummary(accountId, since) {
        const alerts = await this.prisma.anomalyAlert.findMany({
            where: { accountId, type: 'price_overcharge', dismissedAt: null, createdAt: { gte: since } },
            select: { params: true },
        });
        const totalsByCurrency = {};
        for (const alert of alerts) {
            const params = alert.params;
            const currency = typeof params?.currencyCode === 'string' ? params.currencyCode : null;
            if (!currency || !Array.isArray(params?.findings))
                continue;
            for (const finding of params.findings) {
                const amount = Number(finding?.overpaidAmount);
                if (!Number.isFinite(amount) || amount <= 0)
                    continue;
                totalsByCurrency[currency] = Math.round(((totalsByCurrency[currency] ?? 0) + amount) * 100) / 100;
            }
        }
        return { totalsByCurrency, alertCount: alerts.length, since: since.toISOString().slice(0, 10) };
    }
    async markRead(accountId, id) {
        const result = await this.prisma.anomalyAlert.updateMany({
            where: { id, accountId, readAt: null },
            data: { readAt: new Date() },
        });
        return { success: true, updated: result.count };
    }
    async markAllRead(accountId) {
        const result = await this.prisma.anomalyAlert.updateMany({
            where: { accountId, readAt: null },
            data: { readAt: new Date() },
        });
        return { success: true, updated: result.count };
    }
    async markNormal(accountId, userId, id) {
        const alert = await this.prisma.anomalyAlert.findFirst({ where: { id, accountId } });
        if (!alert)
            throw new common_1.NotFoundException('Alert not found');
        const params = (alert.params ?? {});
        const subjectKey = (0, anomaly_helpers_util_1.suppressionSubject)(alert.type, params, alert.categoryId);
        if (!subjectKey)
            throw new common_1.BadRequestException('This alert cannot be marked as normal');
        const label = String(params.merchant ?? params.categoryName ?? '').trim() || subjectKey;
        await this.prisma.anomalySuppression.upsert({
            where: { accountId_type_subjectKey: { accountId, type: alert.type, subjectKey } },
            create: { accountId, type: alert.type, subjectKey, label, createdByUserId: userId },
            update: {},
        });
        await this.prisma.anomalyAlert.update({ where: { id }, data: { dismissedAt: new Date() } });
        return { success: true };
    }
    async listSuppressions(accountId) {
        const rows = await this.prisma.anomalySuppression.findMany({
            where: { accountId },
            orderBy: { createdAt: 'desc' },
        });
        return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
    }
    async removeSuppression(accountId, id) {
        const result = await this.prisma.anomalySuppression.deleteMany({ where: { id, accountId } });
        if (result.count === 0)
            throw new common_1.NotFoundException('Suppression not found');
        return { success: true };
    }
    async dismiss(accountId, id) {
        const result = await this.prisma.anomalyAlert.updateMany({
            where: { id, accountId },
            data: { dismissedAt: new Date() },
        });
        return { success: true, updated: result.count };
    }
    async dismissForExpense(accountId, expenseId) {
        if (!expenseId)
            return;
        try {
            await this.prisma.anomalyAlert.updateMany({
                where: {
                    accountId,
                    dismissedAt: null,
                    OR: [
                        { expenseId },
                        { params: { path: ['otherExpenseId'], equals: expenseId } },
                    ],
                },
                data: { dismissedAt: new Date() },
            });
        }
        catch (error) {
            this.logger.warn(`dismissForExpense failed: ${error}`);
        }
    }
};
exports.AnomalyService = AnomalyService;
exports.AnomalyService = AnomalyService = AnomalyService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        anomaly_detectors_service_1.AnomalyDetectorsService])
], AnomalyService);
//# sourceMappingURL=anomaly.service.js.map