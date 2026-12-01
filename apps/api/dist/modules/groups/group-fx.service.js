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
exports.GroupFxService = exports.MAX_SHARES = exports.FX_MANUAL_RATE_FACTOR = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const group_ledger_1 = require("./group-ledger");
const group_fx_1 = require("./group-fx");
exports.FX_MANUAL_RATE_FACTOR = 3;
exports.MAX_SHARES = 20;
let GroupFxService = class GroupFxService {
    constructor(prisma, rates) {
        this.prisma = prisma;
        this.rates = rates;
    }
    resolveShares(amount, splitType, shares) {
        const ids = shares.map((s) => s.memberId);
        if (new Set(ids).size !== ids.length)
            throw new common_1.BadRequestException('Duplicate share member');
        if (ids.length === 0 || ids.length > exports.MAX_SHARES)
            throw new common_1.BadRequestException('Invalid number of shares');
        try {
            return (0, group_ledger_1.resolveGroupShares)(amount, splitType, shares);
        }
        catch (e) {
            throw new common_1.BadRequestException(e instanceof Error ? e.message : 'Invalid split');
        }
    }
    async groupCurrencyOf(groupId) {
        const g = await this.prisma.expenseGroup.findUnique({ where: { id: groupId }, select: { currencyCode: true } });
        if (!g)
            throw new common_1.NotFoundException('Group not found');
        return g.currencyCode;
    }
    fxUnavailable() {
        return new common_1.BadRequestException({
            code: 'FX_RATE_UNAVAILABLE',
            message: 'No exchange rate is available for that currency right now. Enter the rate or try again later.',
        });
    }
    assertEntryCurrency(code, groupCurrency) {
        if (!(0, group_fx_1.isAllowedEntryCurrency)(code, groupCurrency)) {
            throw new common_1.BadRequestException({ code: 'CURRENCY_UNSUPPORTED', message: 'That currency is not supported' });
        }
    }
    async providerRate(currency, groupCurrency) {
        if (currency === groupCurrency)
            return 1;
        return (0, fx_1.unitRate)(currency, groupCurrency, await (0, fx_1.getRatesSafe)(this.rates, groupCurrency));
    }
    async convertEntry(entryAmount, currency, groupCurrency, manualRate) {
        this.assertEntryCurrency(currency, groupCurrency);
        let rate;
        let source;
        if (currency !== groupCurrency && manualRate !== undefined) {
            const reference = await this.providerRate(currency, groupCurrency);
            if (reference !== null && (manualRate > reference * exports.FX_MANUAL_RATE_FACTOR || manualRate < reference / exports.FX_MANUAL_RATE_FACTOR)) {
                throw new common_1.BadRequestException({
                    code: 'FX_RATE_IMPLAUSIBLE',
                    message: 'That exchange rate is far from the current market rate. Check it and try again.',
                });
            }
            rate = manualRate;
            source = 'manual';
        }
        else {
            rate = await this.providerRate(currency, groupCurrency);
            source = 'provider';
        }
        if (rate === null)
            throw this.fxUnavailable();
        return this.checked((0, group_fx_1.convertAtRate)(entryAmount, currency, groupCurrency, rate, source, new Date()));
    }
    checked(r) {
        if (!r.ok) {
            throw new common_1.BadRequestException({ code: 'FX_AMOUNT_OUT_OF_RANGE', message: 'The converted amount is out of range' });
        }
        return r;
    }
    resolveFxShares(amount, originalAmount, splitType, shares) {
        if (originalAmount === null)
            return this.resolveShares(amount, splitType, shares);
        this.resolveShares(originalAmount, splitType, shares);
        try {
            return (0, group_fx_1.resolveConvertedShares)(amount, originalAmount, splitType, shares);
        }
        catch (e) {
            throw new common_1.BadRequestException(e instanceof Error ? e.message : 'Invalid split');
        }
    }
    async fxPreview(groupId, currency) {
        const groupCurrency = await this.groupCurrencyOf(groupId);
        this.assertEntryCurrency(currency, groupCurrency);
        return { groupCurrency, currencyCode: currency, rate: await this.providerRate(currency, groupCurrency) };
    }
    async resolveEditFigures(groupId, expense, dto) {
        const groupCurrency = await this.groupCurrencyOf(groupId);
        const stored = {
            amount: Number(expense.amount),
            originalAmount: expense.originalAmount == null ? null : Number(expense.originalAmount),
            originalCurrency: expense.originalCurrency ?? null,
            fxRate: expense.fxRate == null ? null : Number(expense.fxRate),
        };
        if (dto.currencyCode !== undefined)
            this.assertEntryCurrency(dto.currencyCode, groupCurrency);
        const plan = (0, group_fx_1.planExpenseFxEdit)(stored, groupCurrency, dto);
        let amount;
        let originalAmount;
        let fxData = {};
        if (plan.kind === 'keep') {
            amount = stored.amount;
            originalAmount = stored.originalCurrency ? stored.originalAmount : null;
        }
        else if (plan.kind === 'reuse') {
            const r = this.checked((0, group_fx_1.convertAtRate)(plan.entryAmount, stored.originalCurrency, groupCurrency, stored.fxRate, 'provider', new Date()));
            amount = r.amount;
            originalAmount = r.fx.originalAmount;
            fxData = { originalAmount };
        }
        else {
            const r = plan.kind === 'group'
                ? await this.convertEntry(plan.entryAmount, groupCurrency, groupCurrency)
                : await this.convertEntry(plan.entryAmount, plan.currency, groupCurrency, plan.kind === 'manual' ? plan.rate : undefined);
            amount = r.amount;
            originalAmount = r.fx.originalAmount;
            fxData = { ...r.fx };
        }
        return { amount, originalAmount, fxData };
    }
};
exports.GroupFxService = GroupFxService;
exports.GroupFxService = GroupFxService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService])
], GroupFxService);
//# sourceMappingURL=group-fx.service.js.map