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
exports.ExchangeRateAlertsService = exports.MAX_ACTIVE_WATCHES = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
function toWatchResponse(watch) {
    return {
        ...watch,
        targetRate: Number(watch.targetRate),
        triggeredRate: watch.triggeredRate != null ? Number(watch.triggeredRate) : null,
    };
}
const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'PLN', 'GBP', 'UAH', 'RUB', 'BYN', 'CZK', 'SEK', 'NOK', 'DKK', 'HUF', 'RON', 'CHF', 'BRL'];
exports.MAX_ACTIVE_WATCHES = 20;
let ExchangeRateAlertsService = class ExchangeRateAlertsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(userId, dto) {
        if (!SUPPORTED_CURRENCIES.includes(dto.fromCurrency) || !SUPPORTED_CURRENCIES.includes(dto.toCurrency)) {
            throw new common_1.BadRequestException('Unsupported currency');
        }
        if (dto.fromCurrency === dto.toCurrency) {
            throw new common_1.BadRequestException('fromCurrency and toCurrency must differ');
        }
        const activeCount = await this.prisma.exchangeRateWatch.count({
            where: { userId, isActive: true },
        });
        if (activeCount >= exports.MAX_ACTIVE_WATCHES) {
            throw new common_1.BadRequestException(`Maximum of ${exports.MAX_ACTIVE_WATCHES} active rate alerts reached`);
        }
        const watch = await this.prisma.exchangeRateWatch.create({
            data: {
                userId,
                fromCurrency: dto.fromCurrency,
                toCurrency: dto.toCurrency,
                targetRate: dto.targetRate,
                direction: dto.direction,
            },
        });
        return toWatchResponse(watch);
    }
    async findAllForUser(userId) {
        const watches = await this.prisma.exchangeRateWatch.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
        });
        return watches.map(toWatchResponse);
    }
    async remove(userId, id) {
        const result = await this.prisma.exchangeRateWatch.deleteMany({
            where: { id, userId },
        });
        if (result.count === 0) {
            throw new common_1.NotFoundException('Rate alert not found');
        }
    }
};
exports.ExchangeRateAlertsService = ExchangeRateAlertsService;
exports.ExchangeRateAlertsService = ExchangeRateAlertsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ExchangeRateAlertsService);
//# sourceMappingURL=exchange-rate-alerts.service.js.map