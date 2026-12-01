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
exports.PetsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const pet_history_util_1 = require("./pet-history.util");
const pet_cost_rules_util_1 = require("./pet-cost-rules.util");
const EXPENSE_SELECT = {
    id: true,
    clientId: true,
    amount: true,
    currencyCode: true,
    date: true,
    merchant: true,
    description: true,
};
function toDateOnly(v) {
    return v === null ? null : new Date(`${v.slice(0, 10)}T00:00:00Z`);
}
let PetsService = class PetsService {
    constructor(prisma, exchangeRateService) {
        this.prisma = prisma;
        this.exchangeRateService = exchangeRateService;
    }
    findAll(accountId) {
        return this.prisma.pet.findMany({ where: { accountId, isDeleted: false }, orderBy: { createdAt: 'asc' } });
    }
    async create(accountId, userId, dto) {
        const categoryRules = dto.categoryRules ? await this.resolveRules(accountId, dto.categoryRules) : [];
        const pet = await this.prisma.pet.create({
            data: {
                accountId,
                userId,
                name: dto.name.trim(),
                species: dto.species ?? 'dog',
                birthday: dto.birthday ? toDateOnly(dto.birthday) : null,
                nextVaccinationDate: dto.nextVaccinationDate ? toDateOnly(dto.nextVaccinationDate) : null,
                nextParasiteTreatmentDate: dto.nextParasiteTreatmentDate ? toDateOnly(dto.nextParasiteTreatmentDate) : null,
                categoryRules: categoryRules,
            },
        });
        if (categoryRules.length === 0)
            return pet;
        return { ...pet, rulesApplied: await (0, pet_cost_rules_util_1.applyPetCategoryRules)(this.prisma, accountId) };
    }
    async findOne(accountId, id) {
        const p = await this.prisma.pet.findFirst({ where: { id, accountId, isDeleted: false } });
        if (!p)
            throw new common_1.NotFoundException('Pet not found');
        return p;
    }
    async update(accountId, id, dto) {
        await this.findOne(accountId, id);
        const categoryRules = dto.categoryRules ? await this.resolveRules(accountId, dto.categoryRules) : undefined;
        const pet = await this.prisma.pet.update({
            where: { id },
            data: {
                ...(dto.name !== undefined && { name: dto.name.trim() }),
                ...(dto.species !== undefined && { species: dto.species }),
                ...(dto.birthday !== undefined && { birthday: toDateOnly(dto.birthday) }),
                ...(dto.nextVaccinationDate !== undefined && { nextVaccinationDate: toDateOnly(dto.nextVaccinationDate) }),
                ...(dto.nextParasiteTreatmentDate !== undefined && {
                    nextParasiteTreatmentDate: toDateOnly(dto.nextParasiteTreatmentDate),
                }),
                ...(categoryRules !== undefined && { categoryRules: categoryRules }),
            },
        });
        if (categoryRules === undefined)
            return pet;
        return { ...pet, rulesApplied: await (0, pet_cost_rules_util_1.applyPetCategoryRules)(this.prisma, accountId) };
    }
    async remove(accountId, id) {
        await this.findOne(accountId, id);
        await this.prisma.pet.update({ where: { id }, data: { isDeleted: true } });
        await (0, pet_cost_rules_util_1.applyPetCategoryRules)(this.prisma, accountId);
        return { success: true };
    }
    async resolveRules(accountId, input) {
        const rules = [];
        for (const r of input) {
            const cat = await this.prisma.category.findFirst({
                where: {
                    OR: [{ id: r.categoryId }, { clientId: r.categoryId }],
                    AND: [{ OR: [{ accountId }, { accountId: null }] }],
                    isDeleted: false,
                    type: 'expense',
                },
                select: { id: true },
            });
            if (!cat)
                throw new common_1.BadRequestException('Unknown expense category');
            if (!rules.some((x) => x.categoryId === cat.id))
                rules.push({ categoryId: cat.id, kind: r.kind });
        }
        return rules;
    }
    async getCategoryRules(accountId, petId) {
        const pet = await this.findOne(accountId, petId);
        const rules = (0, pet_cost_rules_util_1.parsePetCategoryRules)(pet.categoryRules);
        if (rules.length === 0)
            return { rules: [] };
        const rows = await this.prisma.category.findMany({
            where: { id: { in: rules.map((r) => r.categoryId) } },
            select: { id: true, clientId: true },
        });
        const clientOf = new Map(rows.map((r) => [r.id, r.clientId]));
        return {
            rules: rules.map((r) => {
                const clientId = clientOf.get(r.categoryId);
                return { ...r, ids: [r.categoryId, ...(clientId ? [clientId] : [])] };
            }),
        };
    }
    async findCostForExpense(accountId, expenseIdOrClientId) {
        const cost = await this.prisma.petCost.findFirst({
            where: {
                accountId,
                kind: { not: pet_cost_rules_util_1.PET_COST_NONE },
                expense: { accountId, isDeleted: false, OR: [{ id: expenseIdOrClientId }, { clientId: expenseIdOrClientId }] },
                pet: { isDeleted: false },
            },
            select: { petId: true, kind: true, source: true },
        });
        return { cost };
    }
    async resolveExpense(accountId, expenseIdOrClientId) {
        const expense = await this.prisma.expense.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: expenseIdOrClientId }, { clientId: expenseIdOrClientId }] },
            select: { id: true, categoryId: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        return expense;
    }
    async setCost(accountId, petId, expenseIdOrClientId, dto) {
        await this.findOne(accountId, petId);
        const expense = await this.resolveExpense(accountId, expenseIdOrClientId);
        return this.prisma.petCost.upsert({
            where: { expenseId: expense.id },
            create: { accountId, petId, expenseId: expense.id, kind: dto.kind, source: null },
            update: { petId, kind: dto.kind, source: null },
        });
    }
    async setCostsBulk(accountId, petId, dto) {
        await this.findOne(accountId, petId);
        const ids = [...new Set(dto.expenseIds)];
        const expenses = await this.prisma.expense.findMany({
            where: { accountId, isDeleted: false, OR: [{ id: { in: ids } }, { clientId: { in: ids } }] },
            select: { id: true },
        });
        for (const e of expenses) {
            await this.prisma.petCost.upsert({
                where: { expenseId: e.id },
                create: { accountId, petId, expenseId: e.id, kind: dto.kind, source: null },
                update: { petId, kind: dto.kind, source: null },
            });
        }
        return { assigned: expenses.length, notFound: Math.max(0, ids.length - expenses.length) };
    }
    async removeCost(accountId, expenseIdOrClientId) {
        const expense = await this.resolveExpense(accountId, expenseIdOrClientId);
        const existing = await this.prisma.petCost.findFirst({ where: { expenseId: expense.id, accountId } });
        if (!existing || existing.kind === pet_cost_rules_util_1.PET_COST_NONE)
            throw new common_1.NotFoundException('Pet cost not found');
        if (await this.isClaimedByRule(accountId, expense.categoryId)) {
            await this.prisma.petCost.update({ where: { id: existing.id }, data: { kind: pet_cost_rules_util_1.PET_COST_NONE, source: null } });
        }
        else {
            await this.prisma.petCost.delete({ where: { id: existing.id } });
        }
        return { success: true };
    }
    async isClaimedByRule(accountId, categoryId) {
        if (!categoryId)
            return false;
        const pets = await this.prisma.pet.findMany({
            where: { accountId, isDeleted: false },
            select: { categoryRules: true },
        });
        return pets.some((p) => (0, pet_cost_rules_util_1.parsePetCategoryRules)(p.categoryRules).some((r) => r.categoryId === categoryId));
    }
    async listCosts(accountId, petId) {
        await this.findOne(accountId, petId);
        return this.prisma.petCost.findMany({
            where: { accountId, petId, kind: { not: pet_cost_rules_util_1.PET_COST_NONE }, expense: { accountId, isDeleted: false } },
            include: { expense: { select: EXPENSE_SELECT } },
            orderBy: { expense: { date: 'desc' } },
        });
    }
    async getHistory(accountId, petId, months, baseCurrency = 'USD', now = new Date()) {
        await this.findOne(accountId, petId);
        const rows = await this.prisma.petCost.findMany({
            where: { accountId, petId, kind: { not: pet_cost_rules_util_1.PET_COST_NONE }, expense: { accountId, isDeleted: false } },
            include: { expense: { select: EXPENSE_SELECT } },
        });
        const rates = rows.some((r) => r.expense.currencyCode !== baseCurrency)
            ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency)
            : null;
        let fxApproximate = false;
        const inputs = rows.map((r) => {
            const amount = Number(r.expense.amount);
            const amountBase = (0, fx_1.convertAmount)(amount, r.expense.currencyCode, baseCurrency, rates);
            if (amountBase === null)
                fxApproximate = true;
            return {
                expenseId: r.expense.id,
                clientId: r.expense.clientId,
                date: new Date(r.expense.date),
                amount,
                currencyCode: r.expense.currencyCode,
                amountBase,
                merchant: r.expense.merchant,
                description: r.expense.description,
                kind: r.kind,
            };
        });
        const history = (0, pet_history_util_1.computePetHistory)(inputs, months, now);
        const yearStart = Date.UTC(now.getUTCFullYear(), 0, 1);
        const yearTotal = Math.round(inputs.filter((i) => i.date.getTime() >= yearStart && i.amountBase !== null).reduce((s, i) => s + (i.amountBase ?? 0), 0) * 100) / 100;
        return { ...history, yearTotal, currencyCode: baseCurrency, fxApproximate };
    }
};
exports.PetsService = PetsService;
exports.PetsService = PetsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService])
], PetsService);
//# sourceMappingURL=pets.service.js.map