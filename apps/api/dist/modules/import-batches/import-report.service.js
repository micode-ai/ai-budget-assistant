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
exports.ImportReportService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const anomaly_helpers_util_1 = require("../anomaly/anomaly-helpers.util");
const import_report_util_1 = require("./import-report.util");
let ImportReportService = class ImportReportService {
    constructor(prisma, exchangeRateService) {
        this.prisma = prisma;
        this.exchangeRateService = exchangeRateService;
    }
    async getReport(accountId, baseCurrency, batchId) {
        const batch = await this.prisma.importBatch.findFirst({ where: { id: batchId, accountId }, select: { id: true } });
        if (!batch)
            throw new common_1.NotFoundException('Import batch not found');
        const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { encryptionTier: true } });
        const encrypted = (account?.encryptionTier ?? 0) >= 2;
        const [expenses, incomes, subs, budgeted, rates] = await Promise.all([
            encrypted
                ? Promise.resolve([])
                : this.prisma.expense.findMany({
                    where: { accountId, importBatchId: batchId, isDeleted: false },
                    select: {
                        id: true,
                        amount: true,
                        currencyCode: true,
                        date: true,
                        merchant: true,
                        description: true,
                        categoryId: true,
                        category: { select: { name: true, color: true } },
                    },
                }),
            encrypted
                ? Promise.resolve([])
                : this.prisma.income.findMany({
                    where: { accountId, importBatchId: batchId, isDeleted: false },
                    select: { amount: true, currencyCode: true },
                }),
            this.prisma.userSubscription.findMany({ where: { accountId, isActive: true }, select: { name: true } }),
            this.prisma.budgetCategory.findMany({
                where: { isDeleted: false, budget: { accountId, isActive: true, isDeleted: false } },
                select: { categoryId: true },
            }),
            (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency),
        ]);
        return (0, import_report_util_1.buildImportReport)({
            batchId,
            baseCurrency,
            expenses: expenses.map((e) => ({
                id: e.id,
                amount: Number(e.amount),
                currencyCode: e.currencyCode || baseCurrency,
                date: e.date,
                merchant: e.merchant ?? null,
                description: e.description ?? null,
                categoryId: e.categoryId ?? null,
                categoryName: e.category?.name ?? null,
                categoryColor: e.category?.color ?? null,
            })),
            incomes: incomes.map((i) => ({ amount: Number(i.amount), currencyCode: i.currencyCode || baseCurrency })),
            rates,
            trackedSubscriptionNames: new Set(subs.map((s) => (0, anomaly_helpers_util_1.normalizeMerchant)(s.name))),
            budgetedCategoryIds: new Set(budgeted.map((b) => b.categoryId)),
        });
    }
};
exports.ImportReportService = ImportReportService;
exports.ImportReportService = ImportReportService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService])
], ImportReportService);
//# sourceMappingURL=import-report.service.js.map