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
exports.UserSubscriptionsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const expense_category_resolver_util_1 = require("../expenses/expense-category-resolver.util");
let UserSubscriptionsService = class UserSubscriptionsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    computeMonthlyEquivalent(amount, billingCycle) {
        switch (billingCycle) {
            case 'yearly':
                return amount / 12;
            case 'quarterly':
                return amount / 3;
            case 'weekly':
                return amount * (52 / 12);
            default:
                return amount;
        }
    }
    computeDaysUntilRenewal(nextRenewalDate) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const renewal = new Date(nextRenewalDate);
        renewal.setHours(0, 0, 0, 0);
        return Math.round((renewal.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    }
    mapSubscription(sub) {
        return {
            id: sub.id,
            accountId: sub.accountId,
            name: sub.name,
            amount: Number(sub.amount),
            currencyCode: sub.currencyCode,
            billingCycle: sub.billingCycle,
            nextRenewalDate: sub.nextRenewalDate instanceof Date
                ? sub.nextRenewalDate.toISOString().split('T')[0]
                : String(sub.nextRenewalDate),
            categoryId: sub.categoryId ?? null,
            notes: sub.notes ?? null,
            detectedFrom: sub.detectedFrom ?? null,
            isActive: sub.isActive,
            monthlyEquivalent: Math.round(this.computeMonthlyEquivalent(Number(sub.amount), sub.billingCycle) * 100) / 100,
            daysUntilRenewal: this.computeDaysUntilRenewal(sub.nextRenewalDate),
            createdAt: sub.createdAt instanceof Date ? sub.createdAt.toISOString() : String(sub.createdAt),
            updatedAt: sub.updatedAt instanceof Date ? sub.updatedAt.toISOString() : String(sub.updatedAt),
        };
    }
    async findAll(accountId) {
        const subs = await this.prisma.userSubscription.findMany({
            where: { accountId },
            orderBy: [{ isActive: 'desc' }, { nextRenewalDate: 'asc' }],
        });
        return subs.map((s) => this.mapSubscription(s));
    }
    async resolveCategory(accountId, categoryId) {
        if (!categoryId)
            return null;
        return (0, expense_category_resolver_util_1.resolveExpenseCategoryId)(this.prisma, categoryId, accountId, 'expense');
    }
    async create(accountId, dto) {
        const sub = await this.prisma.userSubscription.create({
            data: {
                accountId,
                name: dto.name,
                amount: dto.amount,
                currencyCode: dto.currencyCode,
                billingCycle: dto.billingCycle,
                nextRenewalDate: new Date(dto.nextRenewalDate),
                categoryId: await this.resolveCategory(accountId, dto.categoryId),
                notes: dto.notes ?? null,
                detectedFrom: dto.detectedFrom ?? null,
            },
        });
        return this.mapSubscription(sub);
    }
    async update(accountId, id, dto) {
        const existing = await this.prisma.userSubscription.findFirst({ where: { id, accountId } });
        if (!existing)
            throw new common_1.NotFoundException('Subscription not found');
        const data = {};
        if (dto.name !== undefined)
            data.name = dto.name;
        if (dto.amount !== undefined)
            data.amount = dto.amount;
        if (dto.currencyCode !== undefined)
            data.currencyCode = dto.currencyCode;
        if (dto.billingCycle !== undefined)
            data.billingCycle = dto.billingCycle;
        if (dto.nextRenewalDate !== undefined)
            data.nextRenewalDate = new Date(dto.nextRenewalDate);
        if ('categoryId' in dto)
            data.categoryId = await this.resolveCategory(accountId, dto.categoryId);
        if ('notes' in dto)
            data.notes = dto.notes ?? null;
        if (dto.isActive !== undefined)
            data.isActive = dto.isActive;
        const sub = await this.prisma.userSubscription.update({ where: { id }, data });
        return this.mapSubscription(sub);
    }
    async remove(accountId, id) {
        const existing = await this.prisma.userSubscription.findFirst({ where: { id, accountId } });
        if (!existing)
            throw new common_1.NotFoundException('Subscription not found');
        await this.prisma.userSubscription.delete({ where: { id } });
        return { success: true };
    }
};
exports.UserSubscriptionsService = UserSubscriptionsService;
exports.UserSubscriptionsService = UserSubscriptionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], UserSubscriptionsService);
//# sourceMappingURL=user-subscriptions.service.js.map