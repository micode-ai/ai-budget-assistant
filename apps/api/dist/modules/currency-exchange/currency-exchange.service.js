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
exports.CurrencyExchangeService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
let CurrencyExchangeService = class CurrencyExchangeService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(accountId, userId, dto) {
        if (dto.fromCurrency === dto.toCurrency) {
            throw new common_1.BadRequestException('Source and target currencies must be different');
        }
        return this.prisma.currencyExchange.create({
            data: {
                accountId,
                userId,
                clientId: dto.localId,
                fromCurrency: dto.fromCurrency,
                toCurrency: dto.toCurrency,
                fromAmount: dto.fromAmount,
                toAmount: dto.toAmount,
                exchangeRate: dto.exchangeRate,
                date: new Date(dto.date),
                notes: dto.notes,
            },
        });
    }
    async findAll(accountId, filters = {}) {
        const where = { accountId, isDeleted: false };
        if (filters.startDate) {
            where.date = { ...where.date, gte: new Date(filters.startDate) };
        }
        if (filters.endDate) {
            where.date = { ...where.date, lte: new Date(filters.endDate) };
        }
        if (filters.currency) {
            where.OR = [
                { fromCurrency: filters.currency },
                { toCurrency: filters.currency },
            ];
        }
        return this.prisma.currencyExchange.findMany({
            where,
            orderBy: { date: 'desc' },
        });
    }
    async findOne(accountId, id) {
        const exchange = await this.prisma.currencyExchange.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id }, { clientId: id }],
            },
        });
        if (!exchange) {
            throw new common_1.NotFoundException('Currency exchange not found');
        }
        return exchange;
    }
    async update(accountId, id, dto) {
        const exchange = await this.findOne(accountId, id);
        const data = {};
        if (dto.fromCurrency !== undefined)
            data.fromCurrency = dto.fromCurrency;
        if (dto.toCurrency !== undefined)
            data.toCurrency = dto.toCurrency;
        if (dto.fromAmount !== undefined)
            data.fromAmount = dto.fromAmount;
        if (dto.toAmount !== undefined)
            data.toAmount = dto.toAmount;
        if (dto.exchangeRate !== undefined)
            data.exchangeRate = dto.exchangeRate;
        if (dto.date !== undefined)
            data.date = new Date(dto.date);
        if (dto.notes !== undefined)
            data.notes = dto.notes;
        if (dto.encryptedPayload !== undefined)
            data.encryptedPayload = dto.encryptedPayload;
        if (dto.encryptionKeyVersion !== undefined)
            data.encryptionKeyVersion = dto.encryptionKeyVersion;
        const fromCurrency = data.fromCurrency ?? exchange.fromCurrency;
        const toCurrency = data.toCurrency ?? exchange.toCurrency;
        if (fromCurrency === toCurrency) {
            throw new common_1.BadRequestException('Source and target currencies must be different');
        }
        return this.prisma.currencyExchange.update({
            where: { id: exchange.id },
            data: { ...data, syncVersion: { increment: 1 } },
        });
    }
    async remove(accountId, id) {
        const exchange = await this.findOne(accountId, id);
        await this.prisma.currencyExchange.update({
            where: { id: exchange.id },
            data: {
                isDeleted: true,
                syncVersion: { increment: 1 },
            },
        });
        return { success: true };
    }
};
exports.CurrencyExchangeService = CurrencyExchangeService;
exports.CurrencyExchangeService = CurrencyExchangeService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CurrencyExchangeService);
//# sourceMappingURL=currency-exchange.service.js.map