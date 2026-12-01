"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categoryCacheKey = categoryCacheKey;
exports.resolveCategoryId = resolveCategoryId;
exports.preloadCategories = preloadCategories;
const category_key_util_1 = require("../../common/utils/category-key.util");
function categoryCacheKey(name, type) {
    return `${type}:${name.trim().toLowerCase()}`;
}
async function resolveCategoryId(tx, accountId, suggestedName, cache, kind = 'expense') {
    if (!suggestedName)
        return null;
    const key = categoryCacheKey(suggestedName, kind);
    if (cache.has(key))
        return cache.get(key);
    const cat = await tx.category.findFirst({
        where: { accountId, type: kind, name: { equals: suggestedName, mode: 'insensitive' } },
        select: { id: true },
    });
    const id = cat?.id ?? null;
    cache.set(key, id);
    return id;
}
async function preloadCategories(prisma, accountId, rows, cache) {
    const wanted = new Map();
    for (const row of rows) {
        const name = row.suggestedCategoryName?.trim();
        if (!name)
            continue;
        if (row.kind !== 'expense' && row.kind !== 'income')
            continue;
        const type = row.kind;
        wanted.set(categoryCacheKey(name, type), { name, type });
    }
    if (wanted.size === 0)
        return;
    for (const [key, { name, type }] of wanted) {
        const liveRows = await prisma.category.findMany({ where: { accountId, type, isDeleted: false } });
        const liveMatch = (0, category_key_util_1.matchExistingCategory)(name, type, liveRows ?? []);
        if (liveMatch) {
            cache.set(key, liveMatch.id);
            continue;
        }
        const existing = await prisma.category.findFirst({
            where: { accountId, type, name: { equals: name, mode: 'insensitive' } },
            select: { id: true },
        });
        if (existing) {
            cache.set(key, existing.id);
            continue;
        }
        try {
            const category = await (0, category_key_util_1.createOrReuseKeyed)(prisma, { accountId, name, type });
            cache.set(key, category.id);
        }
        catch {
            const raced = await prisma.category.findFirst({
                where: { accountId, type, name: { equals: name, mode: 'insensitive' } },
                select: { id: true },
            });
            cache.set(key, raced?.id ?? null);
        }
    }
}
//# sourceMappingURL=import-bank-category.util.js.map