"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VEHICLE_COST_KINDS = void 0;
exports.parseCategoryRules = parseCategoryRules;
exports.applyVehicleCategoryRules = applyVehicleCategoryRules;
exports.VEHICLE_COST_KINDS = ['fuel', 'service', 'insurance', 'parking', 'tax', 'other'];
function parseCategoryRules(value) {
    if (!Array.isArray(value))
        return [];
    return value.filter((r) => !!r &&
        typeof r.categoryId === 'string' &&
        exports.VEHICLE_COST_KINDS.includes(r.kind));
}
async function applyVehicleCategoryRules(db, accountId) {
    const vehicles = await db.vehicle.findMany({
        where: { accountId, isDeleted: false },
        select: { id: true, categoryRules: true },
        orderBy: { createdAt: 'asc' },
    });
    const byCategory = new Map();
    for (const v of vehicles) {
        for (const r of parseCategoryRules(v.categoryRules)) {
            if (!byCategory.has(r.categoryId))
                byCategory.set(r.categoryId, { vehicleId: v.id, kind: r.kind });
        }
    }
    const ruleRows = await db.vehicleCost.findMany({
        where: { accountId, source: 'category' },
        select: { id: true, vehicleId: true, kind: true, expense: { select: { categoryId: true, isDeleted: true, isPlanned: true } } },
    });
    const stale = ruleRows.filter((r) => {
        if (r.expense.isDeleted || r.expense.isPlanned || !r.expense.categoryId)
            return true;
        const want = byCategory.get(r.expense.categoryId);
        return !want || want.vehicleId !== r.vehicleId || want.kind !== r.kind;
    });
    if (stale.length > 0)
        await db.vehicleCost.deleteMany({ where: { id: { in: stale.map((r) => r.id) } } });
    let attributed = 0;
    if (byCategory.size > 0) {
        const expenses = await db.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                isPlanned: false,
                isSplitReceivable: false,
                categoryId: { in: [...byCategory.keys()] },
                fuelLog: { is: null },
                OR: [{ vehicleCost: { is: null } }, { vehicleCost: { is: { source: 'category' } } }],
            },
            select: { id: true, categoryId: true, vehicleCost: { select: { vehicleId: true, kind: true } } },
        });
        for (const e of expenses) {
            const want = byCategory.get(e.categoryId);
            if (e.vehicleCost && e.vehicleCost.vehicleId === want.vehicleId && e.vehicleCost.kind === want.kind)
                continue;
            await db.vehicleCost.upsert({
                where: { expenseId: e.id },
                create: { accountId, vehicleId: want.vehicleId, expenseId: e.id, kind: want.kind, source: 'category' },
                update: { vehicleId: want.vehicleId, kind: want.kind, source: 'category' },
            });
            attributed++;
        }
    }
    return { attributed, released: stale.length };
}
//# sourceMappingURL=vehicle-cost-rules.util.js.map