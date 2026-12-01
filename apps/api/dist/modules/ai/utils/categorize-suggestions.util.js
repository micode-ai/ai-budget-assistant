"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIN_EXPENSES_PER_NEW_CATEGORY = exports.MAX_NEW_CATEGORIES = exports.LANGUAGE_NAMES = void 0;
exports.resolveDailyLimit = resolveDailyLimit;
exports.categorizeQuotaKey = categorizeQuotaKey;
exports.categorizeResultKey = categorizeResultKey;
exports.toModelOutcome = toModelOutcome;
exports.mergeOutcomeIntoGroups = mergeOutcomeIntoGroups;
exports.sortedGroups = sortedGroups;
exports.normalizeProposalName = normalizeProposalName;
exports.validateCategorization = validateCategorization;
exports.merchantWords = merchantWords;
exports.matchByMerchant = matchByMerchant;
const crypto_1 = require("crypto");
exports.LANGUAGE_NAMES = {
    en: 'English', pl: 'Polish', de: 'German', es: 'Spanish', fr: 'French',
    ru: 'Russian', ua: 'Ukrainian', be: 'Belarusian', nl: 'Dutch',
    pt: 'European Portuguese', br: 'Brazilian Portuguese',
};
function resolveDailyLimit(raw) {
    const parsed = Number.parseInt(raw ?? '', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 5;
}
function categorizeQuotaKey(accountId) {
    return `aicat:${accountId}:${new Date().toISOString().slice(0, 10)}`;
}
function categorizeResultKey(prefix, accountId, candidateIds, categories) {
    const input = JSON.stringify([
        [...candidateIds].sort(),
        categories.map((c) => `${c.id}:${c.name}`).sort(),
    ]);
    return `${prefix}:${accountId}:${(0, crypto_1.createHash)('sha1').update(input).digest('hex')}`;
}
function toModelOutcome(validated, rows) {
    return {
        assignments: [...validated.assignments].map(([index, categoryId]) => [rows[index].id, categoryId]),
        proposals: validated.proposals.map((p) => ({ name: p.name, ids: p.indexes.map((i) => rows[i].id) })),
    };
}
function mergeOutcomeIntoGroups(groups, claimed, outcome, validIds) {
    for (const [id, categoryId] of outcome?.assignments ?? []) {
        if (!validIds.has(categoryId))
            continue;
        const key = `c:${categoryId}`;
        const g = groups.get(key) ?? { categoryId, proposedName: null, expenseIds: [] };
        g.expenseIds.push(id);
        groups.set(key, g);
        claimed.add(id);
    }
    (outcome?.proposals ?? []).forEach((p, i) => {
        groups.set(`p:${i}`, { categoryId: null, proposedName: p.name, expenseIds: [...p.ids] });
        p.ids.forEach((id) => claimed.add(id));
    });
}
function sortedGroups(groups) {
    return [...groups.entries()]
        .sort(([a], [b]) => (a.startsWith('c:') === b.startsWith('c:') ? 0 : a.startsWith('c:') ? -1 : 1))
        .map(([, g]) => g);
}
exports.MAX_NEW_CATEGORIES = 5;
exports.MIN_EXPENSES_PER_NEW_CATEGORY = 2;
function normalizeProposalName(name) {
    if (typeof name !== 'string')
        return null;
    const collapsed = name.trim().replace(/\s+/g, ' ');
    if (collapsed.length < 2 || collapsed.length > 30)
        return null;
    if (!/\p{L}/u.test(collapsed))
        return null;
    return collapsed;
}
const key = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase();
function isValidIndex(value, count) {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < count;
}
function validateCategorization(raw, candidateCount, categories) {
    const idByName = new Map();
    for (const c of categories)
        idByName.set(key(c.name), c.id);
    const assignments = new Map();
    const claimed = new Set();
    const body = (raw && typeof raw === 'object' ? raw : {});
    const rawAssignments = Array.isArray(body.assignments) ? body.assignments : [];
    for (const a of rawAssignments) {
        if (!a || typeof a !== 'object')
            continue;
        const { index, categoryName } = a;
        if (!isValidIndex(index, candidateCount) || claimed.has(index))
            continue;
        if (typeof categoryName !== 'string')
            continue;
        const id = idByName.get(key(categoryName));
        if (!id)
            continue;
        assignments.set(index, id);
        claimed.add(index);
    }
    const merged = [];
    const rawProposals = Array.isArray(body.newCategories) ? body.newCategories : [];
    for (const p of rawProposals) {
        if (!p || typeof p !== 'object')
            continue;
        const { name, indexes } = p;
        const normalized = normalizeProposalName(name);
        if (!normalized || !Array.isArray(indexes))
            continue;
        const free = indexes.filter((i) => isValidIndex(i, candidateCount) && !claimed.has(i));
        const existingId = idByName.get(key(normalized));
        if (existingId) {
            for (const i of free) {
                assignments.set(i, existingId);
                claimed.add(i);
            }
            continue;
        }
        const same = merged.find((m) => key(m.name) === key(normalized));
        const target = same ?? { name: normalized, indexes: [] };
        if (!same)
            merged.push(target);
        for (const i of free) {
            if (!target.indexes.includes(i))
                target.indexes.push(i);
        }
    }
    const proposals = [];
    for (const m of merged) {
        if (proposals.length >= exports.MAX_NEW_CATEGORIES)
            break;
        const indexes = m.indexes.filter((i) => !claimed.has(i));
        if (indexes.length < exports.MIN_EXPENSES_PER_NEW_CATEGORY)
            continue;
        indexes.forEach((i) => claimed.add(i));
        proposals.push({ name: m.name, indexes });
    }
    const unassigned = [];
    for (let i = 0; i < candidateCount; i++)
        if (!claimed.has(i))
            unassigned.push(i);
    return { assignments, proposals, unassigned };
}
function merchantWords(merchant) {
    return (merchant ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 0);
}
const isPrefix = (short, long) => short.every((w, i) => long[i] === w);
function matchByMerchant(unassigned, groups) {
    const groupWords = groups.map((g) => ({
        key: g.key,
        words: g.merchants.map(merchantWords).filter((w) => w.length > 0),
    }));
    const result = new Map();
    for (const e of unassigned) {
        const words = merchantWords(e.merchant);
        if (words.length === 0)
            continue;
        const matches = groupWords.filter((g) => g.words.some((gw) => {
            const [short, long] = gw.length <= words.length ? [gw, words] : [words, gw];
            const extendsOrEquals = short.length === long.length || short.length >= 2;
            return short[0].length >= 3 && extendsOrEquals && isPrefix(short, long);
        }));
        if (matches.length === 1)
            result.set(e.id, matches[0].key);
    }
    return result;
}
//# sourceMappingURL=categorize-suggestions.util.js.map