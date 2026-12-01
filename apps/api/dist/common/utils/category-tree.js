"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.expandAllocatedCategoryIds = expandAllocatedCategoryIds;
exports.rollUpAllocationSpend = rollUpAllocationSpend;
exports.sortCategoriesAsTree = sortCategoriesAsTree;
function liveChildrenByParent(categories) {
    const byParent = new Map();
    for (const c of categories) {
        if (c.isDeleted || !c.parentId)
            continue;
        const list = byParent.get(c.parentId);
        if (list)
            list.push(c);
        else
            byParent.set(c.parentId, [c]);
    }
    return byParent;
}
function expandAllocatedCategoryIds(allocatedIds, categories) {
    const childrenOf = liveChildrenByParent(categories);
    const out = new Set();
    for (const id of allocatedIds) {
        out.add(id);
        for (const child of childrenOf.get(id) ?? [])
            out.add(child.id);
    }
    return out;
}
function rollUpAllocationSpend(byCategory, allocatedIds, categories) {
    const childrenOf = liveChildrenByParent(categories);
    const out = new Map();
    for (const id of allocatedIds) {
        const ownSpent = byCategory.get(id) ?? 0;
        const children = [];
        let spent = ownSpent;
        for (const child of childrenOf.get(id) ?? []) {
            const childSpent = byCategory.get(child.id) ?? 0;
            if (childSpent === 0)
                continue;
            children.push({ categoryId: child.id, spent: childSpent });
            spent += childSpent;
        }
        children.sort((a, b) => b.spent - a.spent);
        out.set(id, { spent, ownSpent, children });
    }
    return out;
}
function sortCategoriesAsTree(categories) {
    const live = categories.filter((c) => !c.isDeleted);
    const liveIds = new Set(live.map((c) => c.id));
    const childrenOf = new Map();
    const tops = [];
    for (const c of live) {
        if (c.parentId && liveIds.has(c.parentId)) {
            const list = childrenOf.get(c.parentId);
            if (list)
                list.push(c);
            else
                childrenOf.set(c.parentId, [c]);
        }
        else {
            tops.push(c);
        }
    }
    const out = [];
    for (const top of tops) {
        out.push({ category: top, depth: 0 });
        for (const child of childrenOf.get(top.id) ?? []) {
            out.push({ category: child, depth: 1 });
        }
    }
    return out;
}
//# sourceMappingURL=category-tree.js.map