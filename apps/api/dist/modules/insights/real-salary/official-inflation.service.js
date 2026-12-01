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
var OfficialInflationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OfficialInflationService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../../database/prisma.service");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
const eurostat_client_1 = require("./eurostat.client");
const coicop_1 = require("./coicop");
let OfficialInflationService = OfficialInflationService_1 = class OfficialInflationService {
    constructor(prisma, eurostat) {
        this.prisma = prisma;
        this.eurostat = eurostat;
        this.logger = new common_1.Logger(OfficialInflationService_1.name);
    }
    onApplicationBootstrap() {
        void this.prisma.officialInflationRate
            .count()
            .then((n) => (n === 0 ? this.refresh() : 0))
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'OfficialInflationService.bootstrapFill'));
    }
    async scheduledRefresh() {
        await this.refresh();
    }
    async refresh() {
        let rows;
        try {
            rows = await this.eurostat.fetchLatest();
        }
        catch (e) {
            this.logger.warn(`Eurostat refresh failed, keeping stored data: ${String(e)}`);
            return 0;
        }
        if (rows.length === 0) {
            this.logger.warn('Eurostat refresh returned no rows, keeping stored data');
            return 0;
        }
        const now = new Date();
        try {
            await this.prisma.$transaction(rows.map((r) => this.prisma.officialInflationRate.upsert({
                where: { country_division_month: { country: r.country, division: r.division, month: r.month } },
                create: { country: r.country, division: r.division, month: r.month, annualRatePct: r.annualRatePct },
                update: { annualRatePct: r.annualRatePct, fetchedAt: now },
            })));
            this.logger.log(`Eurostat refresh stored ${rows.length} rows`);
            return rows.length;
        }
        catch (e) {
            this.logger.warn(`Storing Eurostat rates failed, keeping stored data: ${String(e)}`);
            return 0;
        }
    }
    async latestFor(country) {
        const latest = await this.prisma.officialInflationRate.findFirst({
            where: { country },
            orderBy: { month: 'desc' },
            select: { month: true },
        });
        if (!latest)
            return null;
        const rows = await this.prisma.officialInflationRate.findMany({
            where: { country, month: latest.month },
            select: { division: true, annualRatePct: true },
        });
        const rates = {};
        for (const r of rows)
            if ((0, coicop_1.isDivision)(r.division))
                rates[r.division] = Number(r.annualRatePct);
        return { month: latest.month, rates };
    }
};
exports.OfficialInflationService = OfficialInflationService;
__decorate([
    (0, schedule_1.Cron)('0 6 1,15 * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], OfficialInflationService.prototype, "scheduledRefresh", null);
exports.OfficialInflationService = OfficialInflationService = OfficialInflationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        eurostat_client_1.EurostatClient])
], OfficialInflationService);
//# sourceMappingURL=official-inflation.service.js.map