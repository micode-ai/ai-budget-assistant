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
exports.VehiclesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const vehicle_cost_rules_util_1 = require("./vehicle-cost-rules.util");
const fuel_stats_util_1 = require("./fuel-stats.util");
const service_interval_util_1 = require("./service-interval.util");
const vehicle_history_util_1 = require("./vehicle-history.util");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const FUEL_LOG_EXPENSE_SELECT = {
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
let VehiclesService = class VehiclesService {
    constructor(prisma, exchangeRateService) {
        this.prisma = prisma;
        this.exchangeRateService = exchangeRateService;
    }
    findAll(accountId) {
        return this.prisma.vehicle.findMany({
            where: { accountId, isDeleted: false },
            orderBy: { createdAt: 'asc' },
        });
    }
    create(accountId, userId, dto) {
        return this.prisma.vehicle.create({
            data: { accountId, userId, name: dto.name.trim(), fuelType: dto.fuelType ?? 'petrol' },
        });
    }
    async update(accountId, id, dto) {
        const existing = await this.findOne(accountId, id);
        let prefillKm = null;
        if (dto.serviceIntervalKm != null && dto.lastServiceKm === undefined && existing.lastServiceKm == null) {
            prefillKm = await this.odometerAtLastService(accountId, id);
        }
        const rearm = dto.nextServiceOdometer !== undefined ||
            dto.serviceIntervalKm !== undefined ||
            dto.lastServiceKm !== undefined;
        return this.prisma.vehicle.update({
            where: { id },
            data: {
                ...(dto.serviceIntervalKm !== undefined && { serviceIntervalKm: dto.serviceIntervalKm }),
                ...(dto.lastServiceKm !== undefined && { lastServiceKm: dto.lastServiceKm }),
                ...(prefillKm != null && { lastServiceKm: prefillKm }),
                ...(dto.name !== undefined && { name: dto.name.trim() }),
                ...(dto.fuelType !== undefined && { fuelType: dto.fuelType }),
                ...(dto.nextInsuranceDate !== undefined && { nextInsuranceDate: toDateOnly(dto.nextInsuranceDate) }),
                ...(dto.nextInspectionDate !== undefined && { nextInspectionDate: toDateOnly(dto.nextInspectionDate) }),
                ...(dto.nextServiceDate !== undefined && { nextServiceDate: toDateOnly(dto.nextServiceDate) }),
                ...(dto.nextServiceOdometer !== undefined && { nextServiceOdometer: dto.nextServiceOdometer }),
                ...(rearm && { serviceOdometerNudgedFor: null }),
            },
        });
    }
    async move(accountId, userId, id, dto) {
        if (dto.targetAccountId === accountId)
            throw new common_1.BadRequestException('Already in this account');
        await this.findOne(accountId, id);
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId: dto.targetAccountId, userId } },
            select: { role: true },
        });
        if (!membership || membership.role === 'viewer')
            throw new common_1.ForbiddenException('You cannot edit the target account');
        const [fillUps, costs] = await Promise.all([
            this.prisma.fuelLog.count({ where: { vehicleId: id, expense: { isDeleted: false } } }),
            this.prisma.vehicleCost.count({ where: { vehicleId: id, kind: { not: 'none' }, expense: { isDeleted: false } } }),
        ]);
        if (fillUps + costs > 0) {
            throw new common_1.ConflictException({ code: 'VEHICLE_IN_USE', message: 'This vehicle has fill-ups; it cannot move' });
        }
        return this.prisma.$transaction(async (tx) => {
            await tx.fuelLog.deleteMany({ where: { vehicleId: id } });
            await tx.vehicleCost.deleteMany({ where: { vehicleId: id } });
            return tx.vehicle.update({ where: { id }, data: { accountId: dto.targetAccountId, categoryRules: [] } });
        });
    }
    async remove(accountId, id) {
        await this.findOne(accountId, id);
        await this.prisma.vehicle.update({ where: { id }, data: { isDeleted: true } });
        return { success: true };
    }
    async findOne(accountId, id) {
        const v = await this.prisma.vehicle.findFirst({ where: { id, accountId, isDeleted: false } });
        if (!v)
            throw new common_1.NotFoundException('Vehicle not found');
        return v;
    }
    async listFuelLogs(accountId, vehicleId) {
        await this.findOne(accountId, vehicleId);
        return this.prisma.fuelLog.findMany({
            where: { accountId, vehicleId, expense: { accountId, isDeleted: false } },
            include: { expense: { select: FUEL_LOG_EXPENSE_SELECT } },
            orderBy: { odometerKm: 'desc' },
        });
    }
    async findFuelLogForExpense(accountId, expenseIdOrClientId) {
        const fuelLog = await this.prisma.fuelLog.findFirst({
            where: {
                accountId,
                expense: { accountId, isDeleted: false, OR: [{ id: expenseIdOrClientId }, { clientId: expenseIdOrClientId }] },
                vehicle: { isDeleted: false },
            },
        });
        const costRow = await this.prisma.vehicleCost.findFirst({
            where: {
                accountId,
                kind: { not: 'none' },
                expense: { accountId, isDeleted: false, OR: [{ id: expenseIdOrClientId }, { clientId: expenseIdOrClientId }] },
                vehicle: { isDeleted: false },
            },
            select: { vehicleId: true, kind: true, source: true },
        });
        return { fuelLog, cost: costRow };
    }
    async lastFuelVehicleId(accountId) {
        const last = await this.prisma.fuelLog.findFirst({
            where: { accountId, vehicle: { isDeleted: false }, expense: { accountId, isDeleted: false } },
            orderBy: { createdAt: 'desc' },
            select: { vehicleId: true },
        });
        return last?.vehicleId ?? null;
    }
    async resolveExpense(accountId, expenseIdOrClientId) {
        const expense = await this.prisma.expense.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: expenseIdOrClientId }, { clientId: expenseIdOrClientId }] },
            select: { id: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        return expense;
    }
    async setCost(accountId, vehicleId, expenseIdOrClientId, dto) {
        await this.findOne(accountId, vehicleId);
        const expense = await this.resolveExpense(accountId, expenseIdOrClientId);
        await this.prisma.fuelLog.deleteMany({ where: { expenseId: expense.id } });
        const row = await this.prisma.vehicleCost.upsert({
            where: { expenseId: expense.id },
            create: { accountId, vehicleId, expenseId: expense.id, kind: dto.kind, source: null },
            update: { vehicleId, kind: dto.kind, source: null },
        });
        if (dto.kind === 'service')
            await this.resetServiceCounter(accountId, vehicleId);
        return row;
    }
    async resetServiceCounter(accountId, vehicleId) {
        const v = await this.prisma.vehicle.findFirst({
            where: { id: vehicleId, accountId, isDeleted: false },
            select: { serviceIntervalKm: true, lastServiceKm: true },
        });
        if (!v || v.serviceIntervalKm == null)
            return;
        const agg = await this.prisma.fuelLog.aggregate({
            where: { accountId, vehicleId, expense: { accountId, isDeleted: false } },
            _max: { odometerKm: true },
        });
        const km = agg._max.odometerKm;
        if (km == null)
            return;
        await this.prisma.vehicle.update({
            where: { id: vehicleId },
            data: { lastServiceKm: Math.max(km, v.lastServiceKm ?? 0), serviceOdometerNudgedFor: null },
        });
    }
    async odometerAtLastService(accountId, vehicleId) {
        const svc = await this.prisma.vehicleCost.findFirst({
            where: { accountId, vehicleId, kind: 'service', expense: { accountId, isDeleted: false } },
            orderBy: { expense: { date: 'desc' } },
            select: { expense: { select: { date: true } } },
        });
        if (!svc)
            return null;
        const log = await this.prisma.fuelLog.findFirst({
            where: { accountId, vehicleId, expense: { accountId, isDeleted: false, date: { lte: svc.expense.date } } },
            orderBy: { odometerKm: 'desc' },
            select: { odometerKm: true },
        });
        return log?.odometerKm ?? null;
    }
    forecastFor(v, logs) {
        return (0, service_interval_util_1.serviceForecast)({
            intervalKm: v.serviceIntervalKm,
            lastServiceKm: v.lastServiceKm,
            legacyTargetKm: v.nextServiceOdometer,
            readings: logs.map((l) => ({ date: new Date(l.expense.date), odometerKm: l.odometerKm })),
            today: new Date(),
        });
    }
    async setCostsBulk(accountId, vehicleId, dto) {
        await this.findOne(accountId, vehicleId);
        const ids = [...new Set(dto.expenseIds)];
        const expenses = await this.prisma.expense.findMany({
            where: { accountId, isDeleted: false, OR: [{ id: { in: ids } }, { clientId: { in: ids } }] },
            select: { id: true, fuelLog: { select: { id: true } } },
        });
        let assigned = 0;
        let skipped = 0;
        for (const e of expenses) {
            if (e.fuelLog) {
                skipped++;
                continue;
            }
            await this.prisma.vehicleCost.upsert({
                where: { expenseId: e.id },
                create: { accountId, vehicleId, expenseId: e.id, kind: dto.kind, source: null },
                update: { vehicleId, kind: dto.kind, source: null },
            });
            assigned++;
        }
        return { assigned, skipped, notFound: Math.max(0, ids.length - expenses.length) };
    }
    async removeCost(accountId, expenseIdOrClientId) {
        const expense = await this.resolveExpense(accountId, expenseIdOrClientId);
        const existing = await this.prisma.vehicleCost.findUnique({ where: { expenseId: expense.id } });
        if (!existing)
            throw new common_1.NotFoundException('Vehicle cost not found');
        await this.prisma.vehicleCost.update({ where: { id: existing.id }, data: { kind: 'none', source: null } });
        return { success: true };
    }
    async listCosts(accountId, vehicleId) {
        await this.findOne(accountId, vehicleId);
        return this.prisma.vehicleCost.findMany({
            where: { accountId, vehicleId, kind: { not: 'none' }, expense: { accountId, isDeleted: false } },
            include: { expense: { select: FUEL_LOG_EXPENSE_SELECT } },
            orderBy: { expense: { date: 'desc' } },
        });
    }
    async getCategoryRules(accountId, vehicleId) {
        const v = await this.findOne(accountId, vehicleId);
        return { rules: await this.withIds((0, vehicle_cost_rules_util_1.parseCategoryRules)(v.categoryRules)) };
    }
    async setCategoryRules(accountId, vehicleId, dto) {
        await this.findOne(accountId, vehicleId);
        const rules = [];
        for (const r of dto.rules) {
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
        await this.prisma.vehicle.update({ where: { id: vehicleId }, data: { categoryRules: rules } });
        const result = await (0, vehicle_cost_rules_util_1.applyVehicleCategoryRules)(this.prisma, accountId);
        return { rules: await this.withIds(rules), ...result };
    }
    async withIds(rules) {
        if (rules.length === 0)
            return [];
        const rows = await this.prisma.category.findMany({
            where: { id: { in: rules.map((r) => r.categoryId) } },
            select: { id: true, clientId: true },
        });
        const clientOf = new Map(rows.map((r) => [r.id, r.clientId]));
        return rules.map((r) => {
            const clientId = clientOf.get(r.categoryId);
            return { ...r, ids: [r.categoryId, ...(clientId ? [clientId] : [])] };
        });
    }
    async upsertFuelLog(accountId, vehicleId, expenseIdOrClientId, dto) {
        await this.findOne(accountId, vehicleId);
        const expense = await this.prisma.expense.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: expenseIdOrClientId }, { clientId: expenseIdOrClientId }],
            },
            select: { id: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        const data = {
            vehicleId,
            liters: dto.liters,
            odometerKm: dto.odometerKm,
            isFullTank: dto.isFullTank ?? true,
        };
        await this.prisma.vehicleCost.deleteMany({ where: { expenseId: expense.id } });
        return this.prisma.fuelLog.upsert({
            where: { expenseId: expense.id },
            create: { accountId, expenseId: expense.id, ...data },
            update: data,
        });
    }
    async removeFuelLog(accountId, expenseIdOrClientId) {
        const log = await this.prisma.fuelLog.findFirst({
            where: {
                accountId,
                expense: { OR: [{ id: expenseIdOrClientId }, { clientId: expenseIdOrClientId }] },
            },
            select: { id: true },
        });
        if (!log)
            throw new common_1.NotFoundException('Fuel log not found');
        await this.prisma.fuelLog.delete({ where: { id: log.id } });
        return { success: true };
    }
    async getStats(accountId, vehicleId, baseCurrency = 'USD') {
        const vehicle = await this.findOne(accountId, vehicleId);
        const since = (0, vehicle_history_util_1.windowStart)(new Date(), 12);
        const [logs, costs] = await Promise.all([
            this.prisma.fuelLog.findMany({
                where: { accountId, vehicleId, expense: { accountId, isDeleted: false } },
                include: { expense: { select: { amount: true, currencyCode: true, date: true } } },
            }),
            this.prisma.vehicleCost.findMany({
                where: { accountId, vehicleId, kind: { not: 'none' }, expense: { accountId, isDeleted: false, date: { gte: since } } },
                include: { expense: { select: { amount: true, currencyCode: true } } },
            }),
        ]);
        const needsFx = logs.some((l) => l.expense.currencyCode !== baseCurrency) || costs.some((c) => c.expense.currencyCode !== baseCurrency);
        const rates = needsFx ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency) : null;
        let fxApproximate = false;
        const stats = (0, fuel_stats_util_1.computeFuelStats)(logs.map((l) => {
            const converted = (0, fx_1.convertAmount)(Number(l.expense.amount), l.expense.currencyCode, baseCurrency, rates);
            if (converted === null)
                fxApproximate = true;
            return {
                date: l.expense.date,
                odometerKm: l.odometerKm,
                liters: Number(l.liters),
                amount: converted ?? 0,
                isFullTank: l.isFullTank,
            };
        }));
        const toBase = (amount, currency) => {
            const v = (0, fx_1.convertAmount)(Number(amount), currency, baseCurrency, rates);
            if (v === null)
                fxApproximate = true;
            return v ?? 0;
        };
        const byKind = { fuel: 0, service: 0, insurance: 0, parking: 0, tax: 0, other: 0 };
        const recentLogs = logs.filter((l) => new Date(l.expense.date) >= since);
        for (const l of recentLogs)
            byKind.fuel += toBase(l.expense.amount, l.expense.currencyCode);
        for (const c of costs)
            byKind[c.kind] = (byKind[c.kind] ?? 0) + toBase(c.expense.amount, c.expense.currencyCode);
        const total = Object.values(byKind).reduce((a, b) => a + b, 0);
        const odo = recentLogs.map((l) => l.odometerKm);
        const km = odo.length >= 2 ? Math.max(...odo) - Math.min(...odo) : 0;
        const r2 = (n) => Math.round(n * 100) / 100;
        const ownership = {
            months: 12,
            total: r2(total),
            perMonth: r2(total / 12),
            byKind: Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, r2(v)])),
            kmLast12Months: km,
            costPerKm: km > 0 ? Math.round((total / km) * 1000) / 1000 : null,
        };
        const latestOdometerKm = logs.length > 0 ? Math.max(...logs.map((l) => l.odometerKm)) : null;
        return { ...stats, currencyCode: baseCurrency, fxApproximate, ownership, latestOdometerKm, serviceForecast: this.forecastFor(vehicle, logs) };
    }
    async getHistory(accountId, vehicleId, months, baseCurrency = 'USD') {
        const vehicle = await this.findOne(accountId, vehicleId);
        const [logs, costs] = await Promise.all([
            this.prisma.fuelLog.findMany({
                where: { accountId, vehicleId, expense: { accountId, isDeleted: false } },
                include: { expense: { select: FUEL_LOG_EXPENSE_SELECT } },
            }),
            this.prisma.vehicleCost.findMany({
                where: { accountId, vehicleId, kind: { not: 'none' }, expense: { accountId, isDeleted: false } },
                include: { expense: { select: FUEL_LOG_EXPENSE_SELECT } },
            }),
        ]);
        const needsFx = logs.some((l) => l.expense.currencyCode !== baseCurrency) || costs.some((c) => c.expense.currencyCode !== baseCurrency);
        const rates = needsFx ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency) : null;
        let fxApproximate = false;
        const base = (amount, currency) => {
            const v = (0, fx_1.convertAmount)(amount, currency, baseCurrency, rates);
            if (v === null)
                fxApproximate = true;
            return v;
        };
        const history = (0, vehicle_history_util_1.computeVehicleHistory)(logs.map((l) => ({
            expenseId: l.expense.id,
            clientId: l.expense.clientId,
            date: new Date(l.expense.date),
            amount: Number(l.expense.amount),
            currencyCode: l.expense.currencyCode,
            amountBase: base(Number(l.expense.amount), l.expense.currencyCode),
            merchant: l.expense.merchant,
            description: l.expense.description,
            liters: Number(l.liters),
            odometerKm: l.odometerKm,
            isFullTank: l.isFullTank,
        })), costs.map((c) => ({
            expenseId: c.expense.id,
            clientId: c.expense.clientId,
            date: new Date(c.expense.date),
            amount: Number(c.expense.amount),
            currencyCode: c.expense.currencyCode,
            amountBase: base(Number(c.expense.amount), c.expense.currencyCode),
            merchant: c.expense.merchant,
            description: c.expense.description,
            kind: c.kind,
        })), months);
        const latestOdometerKm = logs.length > 0 ? Math.max(...logs.map((l) => l.odometerKm)) : null;
        return { ...history, currencyCode: baseCurrency, fxApproximate, latestOdometerKm, serviceForecast: this.forecastFor(vehicle, logs) };
    }
};
exports.VehiclesService = VehiclesService;
exports.VehiclesService = VehiclesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService])
], VehiclesService);
//# sourceMappingURL=vehicles.service.js.map