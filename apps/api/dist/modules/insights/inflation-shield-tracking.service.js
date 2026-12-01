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
exports.InflationShieldTrackingService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../database/prisma.service");
function isP2002(e) {
    return e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
let InflationShieldTrackingService = class InflationShieldTrackingService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    periodMonth(now) {
        return now.toISOString().slice(0, 7);
    }
    async recordRecommendations(accountId, items, baseCurrency, now = new Date()) {
        const periodMonth = this.periodMonth(now);
        for (const it of items) {
            try {
                await this.prisma.inflationShieldRecommendation.create({
                    data: {
                        accountId,
                        canonicalName: it.canonicalName,
                        periodMonth,
                        priceAtRec: it.currentPrice,
                        projectedPrice: it.projectedPrice,
                        qty: it.quantity,
                        projectedSaving: it.projectedSaving,
                        currencyCode: baseCurrency,
                    },
                });
            }
            catch (e) {
                if (!isP2002(e))
                    throw e;
            }
        }
    }
    async reconcilePurchase(accountId, expenseId) {
        const expense = await this.prisma.expense.findFirst({
            where: { id: expenseId, accountId, isDeleted: false },
            select: {
                date: true,
                items: { where: { isDeleted: false, canonicalName: { not: null } }, select: { canonicalName: true, quantity: true } },
            },
        });
        if (!expense || expense.items.length === 0)
            return;
        const active = await this.prisma.inflationShieldRecommendation.findMany({
            where: { accountId, status: 'active' },
        });
        if (active.length === 0)
            return;
        const boughtByName = new Map();
        for (const it of expense.items) {
            const name = it.canonicalName;
            boughtByName.set(name, (boughtByName.get(name) ?? 0) + Number(it.quantity));
        }
        for (const rec of active) {
            const bought = boughtByName.get(rec.canonicalName);
            if (bought == null)
                continue;
            const recDay = new Date(rec.recommendedAt.toISOString().slice(0, 10));
            if (expense.date < recDay)
                continue;
            if (bought < rec.qty * 0.5)
                continue;
            const ratio = Math.min(bought / rec.qty, 1);
            const realized = Math.round(Number(rec.projectedSaving) * ratio * 100) / 100;
            await this.prisma.inflationShieldRecommendation.update({
                where: { id: rec.id },
                data: { status: 'acted', actedAt: new Date(), realizedSaving: realized },
            });
        }
    }
    async getActedRecommendations(accountId) {
        const rows = await this.prisma.inflationShieldRecommendation.findMany({
            where: { accountId, status: 'acted' },
            select: { realizedSaving: true, currencyCode: true },
        });
        return rows.map((r) => ({ realizedSaving: Number(r.realizedSaving ?? 0), currencyCode: r.currencyCode }));
    }
};
exports.InflationShieldTrackingService = InflationShieldTrackingService;
exports.InflationShieldTrackingService = InflationShieldTrackingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], InflationShieldTrackingService);
//# sourceMappingURL=inflation-shield-tracking.service.js.map