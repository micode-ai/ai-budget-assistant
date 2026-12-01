"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyChildCategoryRules = applyChildCategoryRules;
const expense_touch_util_1 = require("../expenses/expense-touch.util");
async function applyChildCategoryRules(db, accountId) {
    const children = await db.child.findMany({
        where: { accountId, isDeleted: false, archivedAt: null, NOT: { categoryIds: { isEmpty: true } } },
        select: { id: true, categoryIds: true },
    });
    const childrenByCategory = new Map();
    for (const c of children) {
        for (const cat of c.categoryIds)
            childrenByCategory.set(cat, [...(childrenByCategory.get(cat) ?? []), c.id]);
    }
    const touched = new Set();
    const ruleLinks = await db.expenseChild.findMany({
        where: { source: 'category', isDeleted: false, child: { accountId } },
        select: {
            id: true,
            childId: true,
            expenseId: true,
            expense: { select: { categoryId: true, isDeleted: true, isPlanned: true } },
        },
    });
    const stale = ruleLinks.filter((l) => {
        if (l.expense.isDeleted || l.expense.isPlanned || !l.expense.categoryId)
            return true;
        return !(childrenByCategory.get(l.expense.categoryId) ?? []).includes(l.childId);
    });
    if (stale.length > 0) {
        await db.expenseChild.updateMany({
            where: { id: { in: stale.map((l) => l.id) } },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        for (const l of stale)
            touched.add(l.expenseId);
    }
    let attributed = 0;
    if (childrenByCategory.size > 0) {
        const expenses = await db.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                isPlanned: false,
                isSplitReceivable: false,
                categoryId: { in: [...childrenByCategory.keys()] },
                expenseChildren: { none: { source: null } },
                items: { none: { childId: { not: null }, isDeleted: false } },
            },
            select: {
                id: true,
                categoryId: true,
                expenseChildren: { where: { isDeleted: false }, select: { childId: true } },
            },
        });
        for (const e of expenses) {
            const want = childrenByCategory.get(e.categoryId) ?? [];
            const have = new Set(e.expenseChildren.map((l) => l.childId));
            if (want.length === have.size && want.every((id) => have.has(id)))
                continue;
            const share = Math.floor(10000 / want.length) / 10000;
            for (let i = 0; i < want.length; i++) {
                const s = i === 0 ? Math.round((1 - share * (want.length - 1)) * 10000) / 10000 : share;
                await db.expenseChild.upsert({
                    where: { expenseId_childId: { expenseId: e.id, childId: want[i] } },
                    create: { expenseId: e.id, childId: want[i], share: s, source: 'category' },
                    update: { share: s, isDeleted: false, source: 'category', syncVersion: { increment: 1 } },
                });
            }
            touched.add(e.id);
            attributed++;
        }
    }
    if (touched.size > 0)
        await (0, expense_touch_util_1.touchExpenses)(db, accountId, { id: { in: [...touched] } });
    return { attributed, released: stale.length };
}
//# sourceMappingURL=child-category-rules.util.js.map