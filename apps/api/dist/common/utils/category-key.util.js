"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeCategoryName = normalizeCategoryName;
exports.matchKeyedCategory = matchKeyedCategory;
exports.matchExistingCategory = matchExistingCategory;
exports.findKeyedCategory = findKeyedCategory;
exports.createOrReuseKeyed = createOrReuseKeyed;
const category_catalog_1 = require("./category-catalog");
function normalizeCategoryName(name) {
    return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}
function matchKeyedCategory(candidateName, type, existing) {
    const norm = normalizeCategoryName(candidateName);
    if (!norm)
        return null;
    const key = (0, category_catalog_1.catalogKeyForName)(candidateName, type);
    if (key !== null) {
        for (const c of existing)
            if (c.systemKey === key)
                return c;
        for (const c of existing)
            if (!c.systemKey && (0, category_catalog_1.catalogKeyForName)(c.name, type) === key)
                return c;
    }
    for (const c of existing)
        if (normalizeCategoryName(c.name) === norm)
            return c;
    return null;
}
function matchExistingCategory(candidateName, type, existing) {
    const norm = normalizeCategoryName(candidateName);
    if (!norm)
        return null;
    for (const c of existing)
        if (normalizeCategoryName(c.name) === norm)
            return c;
    return matchKeyedCategory(candidateName, type, existing);
}
function findKeyedCategory(candidateName, type, existing) {
    return matchKeyedCategory(candidateName, type, existing.filter((c) => c.type === type));
}
async function createOrReuseKeyed(prisma, data) {
    const readLive = async () => {
        const live = await prisma.category.findMany({
            where: { accountId: data.accountId, type: data.type, isDeleted: false },
        });
        return matchKeyedCategory(data.name, data.type, live);
    };
    const found = await readLive();
    if (found)
        return found;
    try {
        return await prisma.category.create({
            data: {
                accountId: data.accountId,
                userId: data.userId,
                name: data.name,
                icon: data.icon,
                color: data.color,
                type: data.type,
                parentId: data.parentId,
                clientId: data.clientId ?? undefined,
                systemKey: (0, category_catalog_1.catalogKeyForName)(data.name, data.type),
            },
        });
    }
    catch (e) {
        if (e?.code !== 'P2002')
            throw e;
        const winner = await readLive();
        if (winner)
            return winner;
        const byName = await prisma.category.findFirst({
            where: { accountId: data.accountId, type: data.type, name: data.name },
        });
        if (!byName)
            throw e;
        if (!byName.isDeleted)
            return byName;
        return prisma.category.update({ where: { id: byName.id }, data: { isDeleted: false } });
    }
}
//# sourceMappingURL=category-key.util.js.map