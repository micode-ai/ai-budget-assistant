"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PET_COST_NONE = void 0;
exports.parsePetCategoryRules = parsePetCategoryRules;
exports.applyPetCategoryRules = applyPetCategoryRules;
const pet_history_util_1 = require("./pet-history.util");
exports.PET_COST_NONE = 'none';
function parsePetCategoryRules(value) {
    if (!Array.isArray(value))
        return [];
    return value.filter((r) => !!r &&
        typeof r.categoryId === 'string' &&
        pet_history_util_1.PET_COST_KINDS.includes(r.kind));
}
async function applyPetCategoryRules(db, accountId) {
    const pets = await db.pet.findMany({
        where: { accountId, isDeleted: false },
        select: { id: true, categoryRules: true },
        orderBy: { createdAt: 'asc' },
    });
    const byCategory = new Map();
    for (const p of pets) {
        for (const r of parsePetCategoryRules(p.categoryRules)) {
            if (!byCategory.has(r.categoryId))
                byCategory.set(r.categoryId, { petId: p.id, kind: r.kind });
        }
    }
    const ruleRows = await db.petCost.findMany({
        where: { accountId, source: 'category' },
        select: { id: true, petId: true, kind: true, expense: { select: { categoryId: true, isDeleted: true, isPlanned: true } } },
    });
    const stale = ruleRows.filter((r) => {
        if (r.expense.isDeleted || r.expense.isPlanned || !r.expense.categoryId)
            return true;
        const want = byCategory.get(r.expense.categoryId);
        return !want || want.petId !== r.petId || want.kind !== r.kind;
    });
    if (stale.length > 0)
        await db.petCost.deleteMany({ where: { id: { in: stale.map((r) => r.id) } } });
    let attributed = 0;
    if (byCategory.size > 0) {
        const expenses = await db.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                isPlanned: false,
                isSplitReceivable: false,
                categoryId: { in: [...byCategory.keys()] },
                OR: [{ petCost: { is: null } }, { petCost: { is: { source: 'category' } } }],
            },
            select: { id: true, categoryId: true, petCost: { select: { petId: true, kind: true } } },
        });
        for (const e of expenses) {
            const want = byCategory.get(e.categoryId);
            if (e.petCost && e.petCost.petId === want.petId && e.petCost.kind === want.kind)
                continue;
            await db.petCost.upsert({
                where: { expenseId: e.id },
                create: { accountId, petId: want.petId, expenseId: e.id, kind: want.kind, source: 'category' },
                update: { petId: want.petId, kind: want.kind, source: 'category' },
            });
            attributed++;
        }
    }
    return { attributed, released: stale.length };
}
//# sourceMappingURL=pet-cost-rules.util.js.map