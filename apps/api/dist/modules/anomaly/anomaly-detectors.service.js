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
var AnomalyDetectorsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnomalyDetectorsService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const ni18n = require("../notifications/notification-i18n");
const price_history_service_1 = require("../price-history/price-history.service");
const receipt_check_util_1 = require("../price-history/receipt-check.util");
const category_attribution_1 = require("../../common/utils/category-attribution");
const anomaly_alert_writer_service_1 = require("./anomaly-alert-writer.service");
const anomaly_helpers_util_1 = require("./anomaly-helpers.util");
let AnomalyDetectorsService = AnomalyDetectorsService_1 = class AnomalyDetectorsService {
    constructor(prisma, priceHistory, config, alertWriter) {
        this.prisma = prisma;
        this.priceHistory = priceHistory;
        this.config = config;
        this.alertWriter = alertWriter;
        this.logger = new common_1.Logger(AnomalyDetectorsService_1.name);
    }
    receiptCheckAlertsEnabled() {
        return this.config.get('RECEIPT_CHECK_ALERTS_ENABLED') === 'true';
    }
    async detectPriceIncrease(accountId, userId, expense) {
        const amount = Number(expense.amount);
        if (amount <= 0)
            return;
        const merchantNorm = expense.merchant?.trim() ? (0, anomaly_helpers_util_1.normalizeMerchant)(expense.merchant) : null;
        const descNorm = expense.description?.trim() ? (0, anomaly_helpers_util_1.normalizeMerchant)(expense.description) : null;
        let prevAmount = null;
        let seriesKey = null;
        if (merchantNorm || descNorm) {
            const subs = await this.prisma.userSubscription.findMany({
                where: { accountId, isActive: true, currencyCode: expense.currencyCode },
                select: { id: true, name: true, amount: true },
            });
            const sub = subs.find((s) => {
                const n = (0, anomaly_helpers_util_1.normalizeMerchant)(s.name);
                return n === merchantNorm || n === descNorm;
            });
            if (sub) {
                prevAmount = Number(sub.amount);
                seriesKey = merchantNorm ?? sub.id;
            }
        }
        if (prevAmount === null && expense.recurringId) {
            const prev = await this.prisma.expense.findFirst({
                where: {
                    accountId,
                    isDeleted: false,
                    recurringId: expense.recurringId,
                    currencyCode: expense.currencyCode,
                    id: { not: expense.id },
                    date: { lt: expense.date },
                },
                orderBy: { date: 'desc' },
                select: { amount: true },
            });
            if (prev) {
                prevAmount = Number(prev.amount);
                seriesKey = merchantNorm ?? expense.recurringId;
            }
        }
        if (prevAmount === null || prevAmount <= 0 || !seriesKey)
            return;
        if (amount <= prevAmount * anomaly_helpers_util_1.PRICE_INCREASE_FACTOR)
            return;
        const params = {
            merchant: expense.merchant ?? expense.description ?? '',
            oldAmount: prevAmount.toFixed(2),
            newAmount: amount.toFixed(2),
            currencyCode: expense.currencyCode,
            percent: Math.round(((amount - prevAmount) / prevAmount) * 100),
        };
        await this.alertWriter.createAlert({
            accountId,
            userId,
            type: 'price_increase',
            dedupKey: `price:${seriesKey}:${(0, anomaly_helpers_util_1.monthKey)(expense.date)}`,
            params,
            expenseId: expense.id,
            pushTitle: (lang) => ni18n.priceIncreaseTitle(lang, params),
            pushBody: (lang) => ni18n.priceIncreaseBody(lang, params),
        });
    }
    async detectRecurringSuggestion(accountId, userId, expense) {
        if (!expense.merchant?.trim())
            return;
        if (expense.isRecurring || expense.recurringId)
            return;
        const merchantNorm = (0, anomaly_helpers_util_1.normalizeMerchant)(expense.merchant);
        const subs = await this.prisma.userSubscription.findMany({
            where: { accountId, isActive: true },
            select: { name: true },
        });
        if (subs.some((s) => (0, anomaly_helpers_util_1.normalizeMerchant)(s.name) === merchantNorm))
            return;
        const charges = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                merchant: { equals: expense.merchant, mode: 'insensitive' },
                amount: expense.amount,
                currencyCode: expense.currencyCode,
                date: { gte: new Date(expense.date.getTime() - 100 * anomaly_helpers_util_1.DAY_MS), lte: expense.date },
            },
            orderBy: { date: 'asc' },
            select: { date: true },
        });
        if (charges.length < 3)
            return;
        const cycle = (0, anomaly_helpers_util_1.detectCycle)(charges.map((c) => c.date));
        if (!cycle)
            return;
        const params = {
            merchant: expense.merchant,
            amount: Number(expense.amount).toFixed(2),
            currencyCode: expense.currencyCode,
            cycle,
        };
        const i18nParams = { merchant: params.merchant, amount: params.amount, currencyCode: params.currencyCode };
        await this.alertWriter.createAlert({
            accountId,
            userId,
            type: 'recurring_suggestion',
            dedupKey: `recur:${merchantNorm}`,
            params,
            expenseId: expense.id,
            pushTitle: (lang) => ni18n.recurringSuggestionTitle(lang, i18nParams),
            pushBody: (lang) => ni18n.recurringSuggestionBody(lang, i18nParams),
        });
    }
    async detectCategorySpike(accountId, userId, categoryId, currencyCode) {
        if (!categoryId)
            return;
        const now = new Date();
        const currentMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        const threeMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3, 1));
        const rows = await this.prisma.expense.findMany({
            where: {
                accountId,
                currencyCode,
                isDeleted: false,
                date: { gte: threeMonthsAgo },
                OR: [
                    { categoryId },
                    { categorySplits: { some: { categoryId, isDeleted: false } } },
                ],
            },
            select: {
                amount: true,
                date: true,
                categoryId: true,
                categorySplits: { where: { isDeleted: false }, select: { categoryId: true, amount: true } },
            },
        });
        let currentAmount = 0;
        const byMonth = new Map();
        for (const e of rows) {
            const share = (0, category_attribution_1.attributeToCategories)(e)
                .filter((a) => a.categoryId === categoryId)
                .reduce((sum, a) => sum + a.amount, 0);
            if (share <= 0)
                continue;
            if (e.date >= currentMonthStart) {
                currentAmount += share;
                continue;
            }
            const k = `${e.date.getUTCFullYear()}-${e.date.getUTCMonth()}`;
            byMonth.set(k, (byMonth.get(k) ?? 0) + share);
        }
        if (currentAmount <= 0)
            return;
        if (byMonth.size < 2)
            return;
        const avg = Array.from(byMonth.values()).reduce((a, b) => a + b, 0) / byMonth.size;
        if (avg <= 0)
            return;
        const rawPercent = ((currentAmount - avg) / avg) * 100;
        if (rawPercent < anomaly_helpers_util_1.SPIKE_THRESHOLD_PERCENT)
            return;
        const percent = Math.round(rawPercent);
        const category = await this.prisma.category.findFirst({
            where: { id: categoryId, accountId },
            select: { name: true },
        });
        const i18nParams = { categoryName: category?.name ?? 'Uncategorized', percent };
        await this.alertWriter.createAlert({
            accountId,
            userId,
            type: 'category_spike',
            dedupKey: `spike:${categoryId}:${(0, anomaly_helpers_util_1.monthKey)(now)}`,
            params: { categoryId, ...i18nParams },
            categoryId,
            pushTitle: (lang) => ni18n.anomalyTitle(lang, i18nParams),
            pushBody: (lang) => ni18n.anomalyBody(lang, i18nParams),
        });
    }
    async detectDuplicateCharge(accountId, userId, expense) {
        const label = (0, anomaly_helpers_util_1.expensePayee)(expense);
        if (!label && expense.source !== 'notification' && expense.source !== 'ocr')
            return;
        const candidates = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                id: { not: expense.id },
                amount: expense.amount,
                currencyCode: expense.currencyCode,
                date: {
                    gte: new Date(expense.date.getTime() - anomaly_helpers_util_1.DAY_MS),
                    lte: new Date(expense.date.getTime() + anomaly_helpers_util_1.DAY_MS),
                },
                ...(expense.importBatchId ? { NOT: { importBatchId: expense.importBatchId } } : {}),
            },
            select: { id: true, merchant: true, description: true, source: true },
        });
        const other = (label ? candidates.find((c) => (0, anomaly_helpers_util_1.expensePayee)(c) === label) : undefined) ??
            (0, anomaly_helpers_util_1.pickPushReceiptCounterpart)(expense, candidates) ??
            (0, anomaly_helpers_util_1.pickManualReceiptCounterpart)(expense, candidates);
        if (!other)
            return;
        const autoSources = new Set(['notification', 'import']);
        const expenseIsAuto = autoSources.has(expense.source ?? '');
        const otherIsAuto = autoSources.has(other.source ?? '');
        const expenseIsReceipt = expense.source === 'ocr';
        const otherIsReceipt = other.source === 'ocr';
        const expenseIsManual = (0, anomaly_helpers_util_1.isUserEnteredSource)(expense.source);
        const otherIsManual = (0, anomaly_helpers_util_1.isUserEnteredSource)(other.source);
        const suggestMerge = ((expenseIsAuto || expenseIsManual) && otherIsReceipt) || ((otherIsAuto || otherIsManual) && expenseIsReceipt);
        const params = {
            merchant: expense.merchant?.trim() || expense.description?.trim() || other.merchant?.trim() || other.description?.trim() || '',
            amount: Number(expense.amount).toFixed(2),
            currencyCode: expense.currencyCode,
            otherExpenseId: other.id,
            ...(suggestMerge ? { suggestMerge: true } : {}),
        };
        await this.alertWriter.createAlert({
            accountId,
            userId,
            type: 'duplicate_charge',
            dedupKey: `dup:${expense.id}`,
            params,
            expenseId: expense.id,
            pushTitle: (lang) => ni18n.duplicateChargeTitle(lang, { merchant: params.merchant, amount: params.amount, currencyCode: params.currencyCode }),
            pushBody: (lang) => ni18n.duplicateChargeBody(lang, { merchant: params.merchant, amount: params.amount, currencyCode: params.currencyCode }),
        });
    }
    async detectPossibleMerge(accountId, userId, expense) {
        const label = (0, anomaly_helpers_util_1.expensePayee)(expense);
        if (!label)
            return;
        const candidates = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                id: { not: expense.id },
                currencyCode: { not: expense.currencyCode },
                date: {
                    gte: new Date(expense.date.getTime() - anomaly_helpers_util_1.DAY_MS),
                    lte: new Date(expense.date.getTime() + anomaly_helpers_util_1.DAY_MS),
                },
            },
            select: { id: true, merchant: true, description: true, currencyCode: true, amount: true },
        });
        const other = candidates.find((c) => (0, anomaly_helpers_util_1.expensePayee)(c) === label);
        if (!other)
            return;
        const params = {
            expenseId: expense.id,
            otherExpenseId: other.id,
            merchant: expense.merchant?.trim() || expense.description?.trim() || '',
            currencyA: expense.currencyCode,
            currencyB: other.currencyCode,
            amountA: Number(expense.amount).toFixed(2),
            amountB: Number(other.amount).toFixed(2),
        };
        const dedupKey = `merge:${[expense.id, other.id].sort().join(':')}`;
        await this.alertWriter.createAlert({
            accountId,
            userId,
            type: 'possible_merge',
            dedupKey,
            params,
            expenseId: expense.id,
            pushTitle: (lang) => ni18n.possibleMergeTitle(lang, params),
            pushBody: (lang) => ni18n.possibleMergeBody(lang, params),
        });
    }
    async detectPriceOvercharge(accountId, userId, expense) {
        try {
            const merchant = expense.merchant?.trim();
            if (!merchant)
                return;
            const items = await this.prisma.expenseItem.findMany({
                where: { expenseId: expense.id, isDeleted: false, canonicalName: { not: null } },
                select: { canonicalName: true, quantity: true, unitPrice: true, totalPrice: true },
            });
            if (items.length === 0)
                return;
            const lines = items.map((item) => ({
                canonicalName: item.canonicalName,
                quantity: Number(item.quantity) > 0 ? Number(item.quantity) : 1,
                unitPrice: (0, receipt_check_util_1.perUnitPrice)(item),
            }));
            const config = (0, receipt_check_util_1.resolveReceiptCheckConfig)(process.env);
            const now = expense.date;
            const since = new Date(now.getTime() - config.lookbackWeeks * 7 * anomaly_helpers_util_1.DAY_MS);
            const history = await this.priceHistory.getProductTrendsFor(accountId, lines.map((l) => l.canonicalName), merchant.toLowerCase(), since, expense.currencyCode, expense.id);
            const { findings } = (0, receipt_check_util_1.checkReceiptPrices)({
                lines,
                history,
                merchant,
                currencyCode: expense.currencyCode,
                now,
                config,
            });
            if (findings.length === 0)
                return;
            if (!this.receiptCheckAlertsEnabled()) {
                const totalAmount = findings.reduce((sum, f) => sum + f.overpaidAmount, 0).toFixed(2);
                this.logger.log(`[PriceCheck] ${findings.length} line(s) above the usual price, total ${totalAmount} ${expense.currencyCode} — alert write disabled`);
                return;
            }
            await this.alertWriter.createAlert({
                accountId,
                userId,
                type: 'price_overcharge',
                dedupKey: `overcharge:${expense.id}`,
                expenseId: expense.id,
                params: {
                    merchant,
                    currencyCode: expense.currencyCode,
                    totalAmount: findings.reduce((sum, f) => sum + f.overpaidAmount, 0).toFixed(2),
                    findings,
                },
                skipPush: true,
            });
        }
        catch (error) {
            this.logger.warn(`[PriceCheck] detectPriceOvercharge skipped: ${error}`);
        }
    }
};
exports.AnomalyDetectorsService = AnomalyDetectorsService;
exports.AnomalyDetectorsService = AnomalyDetectorsService = AnomalyDetectorsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        price_history_service_1.PriceHistoryService,
        config_1.ConfigService,
        anomaly_alert_writer_service_1.AnomalyAlertWriterService])
], AnomalyDetectorsService);
//# sourceMappingURL=anomaly-detectors.service.js.map