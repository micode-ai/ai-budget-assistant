"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveExpenseCategoryId = resolveExpenseCategoryId;
exports.resolveCategoryIdForUpdate = resolveCategoryIdForUpdate;
const common_1 = require("@nestjs/common");
const category_key_util_1 = require("../../common/utils/category-key.util");
const category_catalog_1 = require("../../common/utils/category-catalog");
const logger = new common_1.Logger('CategoryResolver');
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let keyBySlug = null;
let namesBySlug = null;
function buildSlugIndex() {
    keyBySlug = new Map();
    namesBySlug = new Map();
    for (const [typed, key] of (0, category_catalog_1.catalogNameIndex)()) {
        const sep = typed.indexOf(':');
        const type = typed.slice(0, sep);
        const name = typed.slice(sep + 1);
        const s = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
        if (!/[a-z0-9]/.test(s))
            continue;
        const id = `${type}:${s}`;
        const prev = keyBySlug.get(id);
        keyBySlug.set(id, prev === undefined || prev === key ? key : null);
        const names = namesBySlug.get(id) ?? new Set();
        names.add(name);
        namesBySlug.set(id, names);
    }
}
function catalogKeyForSlug(slug, kind) {
    if (!keyBySlug)
        buildSlugIndex();
    return keyBySlug.get(`${kind}:${slug.toLowerCase()}`) ?? null;
}
function catalogNamesForSlug(slug, kind) {
    if (!namesBySlug)
        buildSlugIndex();
    return namesBySlug.get(`${kind}:${slug.toLowerCase()}`) ?? new Set();
}
async function resolveExpenseCategoryId(prisma, categoryId, accountId, kind = 'expense', fallbackName) {
    if (!categoryId)
        return null;
    if (UUID_RE.test(categoryId)) {
        const owned = await prisma.category.findUnique({
            where: { id: categoryId },
            select: { id: true, accountId: true, type: true },
        });
        if (owned?.accountId === accountId && (!owned.type || owned.type === kind))
            return owned.id;
        const byClientId = await prisma.category.findFirst({
            where: { accountId, clientId: categoryId },
            select: { id: true },
        });
        if (byClientId)
            return byClientId.id;
        if (fallbackName && fallbackName !== categoryId) {
            return resolveExpenseCategoryId(prisma, fallbackName, accountId, kind);
        }
        logger.warn(`Unresolvable category id ${categoryId} for account ${accountId} - neither a category of this account nor a known clientId`);
        return null;
    }
    if (!categoryId.startsWith('default-')) {
        const liveRows = await prisma.category.findMany({ where: { accountId, type: kind, isDeleted: false } });
        const liveMatch = (0, category_key_util_1.matchExistingCategory)(categoryId, kind, liveRows ?? []);
        if (liveMatch)
            return liveMatch.id;
    }
    const category = await prisma.category.findFirst({
        where: { accountId, type: kind, name: { equals: categoryId, mode: 'insensitive' } },
        orderBy: { isDeleted: 'asc' },
    });
    if (category)
        return category.id;
    const defaultMatch = categoryId.match(/^default-(?:exp|inc)-(.+)$/);
    if (defaultMatch) {
        const key = catalogKeyForSlug(defaultMatch[1], kind);
        if (key) {
            const liveRows = await prisma.category.findMany({ where: { accountId, type: kind, isDeleted: false } });
            const rows = liveRows ?? [];
            const seedNames = catalogNamesForSlug(defaultMatch[1], kind);
            const byName = rows.find((c) => seedNames.has((0, category_key_util_1.normalizeCategoryName)(c.name)));
            if (byName)
                return byName.id;
            const byKey = rows.find((c) => c.systemKey === key) ??
                (0, category_key_util_1.matchKeyedCategory)((0, category_catalog_1.catalogName)(key, kind, 'en'), kind, rows.filter((c) => !c.systemKey));
            if (byKey)
                return byKey.id;
        }
        const words = defaultMatch[1].split(/-+/).filter((w) => w.length > 0);
        if (words.length > 0) {
            const matched = await prisma.category.findFirst({
                where: {
                    accountId,
                    type: kind,
                    isDeleted: false,
                    AND: words.map((word) => ({ name: { contains: word, mode: 'insensitive' } })),
                },
            });
            if (matched)
                return matched.id;
        }
    }
    if (!categoryId.startsWith('default-')) {
        const created = await (0, category_key_util_1.createOrReuseKeyed)(prisma, { accountId, name: categoryId, type: kind });
        return created.id;
    }
    return null;
}
async function resolveCategoryIdForUpdate(prisma, categoryId, accountId, kind = 'expense') {
    if (categoryId === undefined)
        return undefined;
    if (!categoryId)
        return null;
    const resolved = await resolveExpenseCategoryId(prisma, categoryId, accountId, kind);
    return resolved ?? undefined;
}
//# sourceMappingURL=expense-category-resolver.util.js.map