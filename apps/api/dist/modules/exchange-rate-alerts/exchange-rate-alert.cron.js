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
var ExchangeRateAlertCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExchangeRateAlertCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const RATE_WATCH_HISTORY_RETENTION_DAYS = 90;
let ExchangeRateAlertCron = ExchangeRateAlertCron_1 = class ExchangeRateAlertCron {
    constructor(prisma, notificationsService, exchangeRateService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.exchangeRateService = exchangeRateService;
        this.logger = new common_1.Logger(ExchangeRateAlertCron_1.name);
    }
    async checkWatches() {
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.exchangeRateWatch.findMany({
            where: { isActive: true },
            orderBy: { id: 'asc' },
            take: 500,
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }));
        for await (const page of pages) {
            const byFromCurrency = new Map();
            for (const watch of page) {
                const bucket = byFromCurrency.get(watch.fromCurrency) ?? [];
                bucket.push(watch);
                byFromCurrency.set(watch.fromCurrency, bucket);
            }
            for (const [fromCurrency, watches] of byFromCurrency) {
                let rates = null;
                try {
                    rates = (await this.exchangeRateService.getRates(fromCurrency)).rates;
                }
                catch (err) {
                    this.logger.warn(`Failed to fetch rates for ${fromCurrency}: ${err}`);
                    continue;
                }
                for (const watch of watches) {
                    try {
                        await this.checkOne(watch, rates);
                    }
                    catch (err) {
                        this.logger.warn(`checkOne failed for watch ${watch.id}: ${err}`);
                    }
                }
            }
        }
    }
    async cleanupOldHistory() {
        const cutoff = new Date(Date.now() - RATE_WATCH_HISTORY_RETENTION_DAYS * 24 * 60 * 60 * 1000);
        try {
            const { count } = await this.prisma.exchangeRateWatch.deleteMany({
                where: { isActive: false, triggeredAt: { lt: cutoff } },
            });
            if (count > 0)
                this.logger.log(`Pruned ${count} triggered exchange rate watch(es) older than ${RATE_WATCH_HISTORY_RETENTION_DAYS} days`);
        }
        catch (err) {
            this.logger.warn(`Exchange rate watch history cleanup failed: ${err}`);
        }
    }
    async checkOne(watch, rates) {
        const rate = rates[watch.toCurrency];
        if (!rate || rate <= 0)
            return;
        const target = Number(watch.targetRate);
        const hit = watch.direction === 'above' ? rate >= target : rate <= target;
        if (!hit)
            return;
        await this.prisma.exchangeRateWatch.update({
            where: { id: watch.id },
            data: { isActive: false, triggeredAt: new Date(), triggeredRate: rate },
        });
        const rateDisplay = rate.toFixed(4);
        const sentOk = await this.notificationsService.sendToUser(watch.userId, (lang) => ni18n.rateWatchHitTitle(lang, { fromCurrency: watch.fromCurrency, toCurrency: watch.toCurrency }), (lang) => ni18n.rateWatchHitBody(lang, { fromCurrency: watch.fromCurrency, toCurrency: watch.toCurrency, rate: rateDisplay }), { fromCurrency: watch.fromCurrency, toCurrency: watch.toCurrency }, 'rate_watch_hit');
        if (!sentOk) {
            await this.prisma.exchangeRateWatch.update({
                where: { id: watch.id },
                data: { isActive: true, triggeredAt: null, triggeredRate: null },
            });
        }
    }
};
exports.ExchangeRateAlertCron = ExchangeRateAlertCron;
__decorate([
    (0, schedule_1.Cron)('0 * * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ExchangeRateAlertCron.prototype, "checkWatches", null);
__decorate([
    (0, schedule_1.Cron)('0 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ExchangeRateAlertCron.prototype, "cleanupOldHistory", null);
exports.ExchangeRateAlertCron = ExchangeRateAlertCron = ExchangeRateAlertCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        exchange_rate_service_1.ExchangeRateService])
], ExchangeRateAlertCron);
//# sourceMappingURL=exchange-rate-alert.cron.js.map