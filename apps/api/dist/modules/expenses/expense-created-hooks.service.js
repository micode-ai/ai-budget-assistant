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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var ExpenseCreatedHooksService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpenseCreatedHooksService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const anomaly_service_1 = require("../anomaly/anomaly.service");
const anomaly_helpers_util_1 = require("../anomaly/anomaly-helpers.util");
const family_feed_service_1 = require("../family-feed/family-feed.service");
const community_price_service_1 = require("../community-prices/community-price.service");
const inflation_shield_tracking_service_1 = require("../insights/inflation-shield-tracking.service");
const product_rules_service_1 = require("../merchant-rules/product-rules.service");
const wallet_currency_service_1 = require("../wallet/wallet-currency.service");
const expense_cache_util_1 = require("./expense-cache.util");
const expense_cross_account_service_1 = require("./expense-cross-account.service");
const receipt_duplicate_service_1 = require("./receipt-duplicate.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const group_budget_mirror_service_1 = require("../groups/group-budget-mirror.service");
let ExpenseCreatedHooksService = ExpenseCreatedHooksService_1 = class ExpenseCreatedHooksService {
    constructor(prisma, anomalyService, cacheService, familyFeed, communityPrices, shieldTracking, productRules, walletCurrency, crossAccount, groupMirror) {
        this.prisma = prisma;
        this.anomalyService = anomalyService;
        this.cacheService = cacheService;
        this.familyFeed = familyFeed;
        this.communityPrices = communityPrices;
        this.shieldTracking = shieldTracking;
        this.productRules = productRules;
        this.walletCurrency = walletCurrency;
        this.crossAccount = crossAccount;
        this.groupMirror = groupMirror;
        this.logger = new common_1.Logger(ExpenseCreatedHooksService_1.name);
    }
    async mergeBankCopy(accountId, userId, receiptId, bankId) {
        if (!this.crossAccount)
            return;
        const bank = await this.prisma.expense.findFirst({
            where: {
                accountId,
                isDeleted: false,
                id: { not: receiptId },
                source: { in: [...receipt_duplicate_service_1.RECEIPT_MERGEABLE_SOURCES] },
                OR: [{ id: bankId }, { clientId: bankId }],
            },
            select: { id: true },
        });
        if (!bank)
            return;
        await this.crossAccount.mergeExpenses(accountId, userId, { keepId: receiptId, mergeId: bank.id });
    }
    async reconcileNotificationStub(accountId, newExpenseId) {
        const e = await this.prisma.expense.findFirst({
            where: { id: newExpenseId, accountId, isDeleted: false },
            select: {
                id: true,
                amount: true,
                currencyCode: true,
                date: true,
                merchant: true,
                description: true,
            },
        });
        if (!e)
            return;
        const label = (0, anomaly_helpers_util_1.expensePayee)(e);
        if (!label)
            return;
        const stubs = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                source: 'notification',
                id: { not: e.id },
                amount: e.amount,
                currencyCode: e.currencyCode,
                date: {
                    gte: new Date(e.date.getTime() - anomaly_helpers_util_1.DUP_DAY_MS),
                    lte: new Date(e.date.getTime() + anomaly_helpers_util_1.DUP_DAY_MS),
                },
            },
            select: { id: true, merchant: true, description: true },
        });
        const stub = stubs.find((s) => (0, anomaly_helpers_util_1.expensePayee)(s) === label);
        if (!stub)
            return;
        await this.prisma.expense.update({
            where: { id: stub.id },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        void this.anomalyService.dismissForExpense(accountId, stub.id);
        await (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cacheService, accountId);
    }
    async onExpenseCreated(accountId, userId, expense, learnableItems, options = {}) {
        const run = async () => {
            if (expense.source === 'ocr' && options.mergeWithExpenseId) {
                await this.mergeBankCopy(accountId, userId, expense.id, options.mergeWithExpenseId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.mergeBankCopy'));
            }
            if (expense.source !== 'notification' && expense.source !== 'ocr') {
                await this.reconcileNotificationStub(accountId, expense.id).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.reconcileNotificationStub'));
            }
            await this.anomalyService
                .checkExpense(accountId, userId, expense.id)
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.checkExpense'));
            if (expense.source !== 'group')
                this.groupMirror?.afterPersonalWrite(accountId, userId);
        };
        void run().catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.onExpenseCreated#run'));
        void this.familyFeed
            ?.recordEvent(accountId, userId, 'EXPENSE_ADDED', expense.id, {
            amount: Number(expense.amount),
            currency: expense.currencyCode,
        })
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.recordEvent'));
        void this.communityPrices
            ?.recordContribution(accountId, userId, expense.id, options.scanAttestation)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.recordContribution'));
        void this.shieldTracking
            ?.reconcilePurchase(accountId, expense.id)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.reconcilePurchase'));
        void this.cacheService
            .delByPrefix(`shield:${accountId}:`)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.invalidateShieldCache'));
        if (learnableItems.length > 0) {
            void this.productRules
                ?.upsertRules(accountId, learnableItems)
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.upsertRules'));
        }
        void this.walletCurrency
            ?.ensureCurrencies(accountId, userId, [expense.currencyCode])
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseCreatedHooksService.ensureCurrencies'));
    }
};
exports.ExpenseCreatedHooksService = ExpenseCreatedHooksService;
exports.ExpenseCreatedHooksService = ExpenseCreatedHooksService = ExpenseCreatedHooksService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Optional)()),
    __param(4, (0, common_1.Optional)()),
    __param(5, (0, common_1.Optional)()),
    __param(6, (0, common_1.Optional)()),
    __param(7, (0, common_1.Optional)()),
    __param(8, (0, common_1.Optional)()),
    __param(9, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        anomaly_service_1.AnomalyService,
        cache_service_1.CacheService,
        family_feed_service_1.FamilyFeedService,
        community_price_service_1.CommunityPriceService,
        inflation_shield_tracking_service_1.InflationShieldTrackingService,
        product_rules_service_1.ProductRulesService,
        wallet_currency_service_1.WalletCurrencyService,
        expense_cross_account_service_1.ExpenseCrossAccountService,
        group_budget_mirror_service_1.GroupBudgetMirrorService])
], ExpenseCreatedHooksService);
//# sourceMappingURL=expense-created-hooks.service.js.map