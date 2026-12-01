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
exports.UtilitiesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const utility_stats_util_1 = require("./utility-stats.util");
let UtilitiesService = class UtilitiesService {
    constructor(prisma, exchangeRateService) {
        this.prisma = prisma;
        this.exchangeRateService = exchangeRateService;
    }
    expenseWhere(accountId, idOrClientId) {
        return { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] };
    }
    async findForExpense(accountId, expenseIdOrClientId) {
        return this.prisma.utilityReading.findFirst({
            where: { accountId, expense: this.expenseWhere(accountId, expenseIdOrClientId) },
        });
    }
    async upsert(accountId, expenseIdOrClientId, dto) {
        const expense = await this.prisma.expense.findFirst({
            where: this.expenseWhere(accountId, expenseIdOrClientId),
            select: { id: true, amount: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        const data = {
            kind: dto.kind,
            consumption: dto.consumption,
            unit: dto.unit,
            propertyLabel: dto.propertyLabel?.trim() || null,
            unitPrice: Math.round((Number(expense.amount) / dto.consumption) * 1e5) / 1e5,
        };
        return this.prisma.utilityReading.upsert({
            where: { expenseId: expense.id },
            create: { accountId, expenseId: expense.id, ...data },
            update: data,
        });
    }
    async remove(accountId, expenseIdOrClientId) {
        const reading = await this.findForExpense(accountId, expenseIdOrClientId);
        if (!reading)
            throw new common_1.NotFoundException('Utility reading not found');
        await this.prisma.utilityReading.delete({ where: { id: reading.id } });
        return { success: true };
    }
    async getSummary(accountId, baseCurrency = 'USD', property) {
        const rows = await this.prisma.utilityReading.findMany({
            where: { accountId, expense: { accountId, isDeleted: false, isPlanned: false } },
            include: { expense: { select: { amount: true, currencyCode: true, date: true } } },
        });
        const properties = [...new Set(rows.map((r) => r.propertyLabel).filter((p) => !!p))].sort();
        const scoped = property ? rows.filter((r) => r.propertyLabel === property) : rows;
        const rates = scoped.some((r) => r.expense.currencyCode !== baseCurrency)
            ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency)
            : null;
        let fxApproximate = false;
        const kinds = (0, utility_stats_util_1.computeUtilityStats)(scoped.map((r) => {
            const cost = (0, fx_1.convertAmount)(Number(r.expense.amount), r.expense.currencyCode, baseCurrency, rates);
            if (cost === null)
                fxApproximate = true;
            return {
                date: r.expense.date,
                kind: r.kind,
                unit: r.unit,
                consumption: Number(r.consumption),
                cost,
            };
        }));
        return { currencyCode: baseCurrency, fxApproximate, kinds, properties };
    }
};
exports.UtilitiesService = UtilitiesService;
exports.UtilitiesService = UtilitiesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService])
], UtilitiesService);
//# sourceMappingURL=utilities.service.js.map