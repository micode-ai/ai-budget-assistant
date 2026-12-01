"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECEIPT_SPLIT_DEFAULTS = void 0;
exports.receiptTotalsReconcile = receiptTotalsReconcile;
exports.buildCategorySplits = buildCategorySplits;
exports.rescaleSplits = rescaleSplits;
exports.RECEIPT_SPLIT_DEFAULTS = { tolerancePct: 5 };
const toCents = (amount) => Math.round(amount * 100);
const fromCents = (cents) => Math.round(cents) / 100;
const isUsableAmount = (amount) => Number.isFinite(amount) && amount > 0;
function receiptTotalsReconcile(params) {
    const { items, total, discount, deposit } = params;
    const tolerancePct = params.tolerancePct ?? exports.RECEIPT_SPLIT_DEFAULTS.tolerancePct;
    if (!Number.isFinite(total) || total <= 0)
        return false;
    const usable = items.filter((i) => isUsableAmount(i.amount));
    if (usable.length === 0)
        return false;
    const totalCents = toCents(total);
    const netItemsCents = usable.reduce((sum, i) => {
        const lineDiscountCents = i.lineDiscount ? toCents(i.lineDiscount) : 0;
        return sum + Math.max(0, toCents(i.amount) - lineDiscountCents);
    }, 0);
    const discountCents = typeof discount === 'number' && Number.isFinite(discount) && discount > 0 ? toCents(discount) : 0;
    const depositCents = typeof deposit === 'number' && Number.isFinite(deposit) && deposit > 0 ? toCents(deposit) : 0;
    const gapPct = (Math.abs(netItemsCents - discountCents + depositCents - totalCents) / Math.max(totalCents, netItemsCents)) * 100;
    return gapPct <= tolerancePct;
}
function buildCategorySplits(params) {
    const { items, total, discount, deposit, depositGroup } = params;
    const config = params.config ?? exports.RECEIPT_SPLIT_DEFAULTS;
    if (!Number.isFinite(total) || total <= 0)
        return [];
    const usable = items.filter((i) => isUsableAmount(i.amount));
    if (usable.length === 0)
        return [];
    const totalCents = toCents(total);
    if (!receiptTotalsReconcile({ items: usable, total, discount, deposit, tolerancePct: config.tolerancePct })) {
        return [];
    }
    const netItemsCents = usable.reduce((sum, i) => {
        const lineDiscountCents = i.lineDiscount ? toCents(i.lineDiscount) : 0;
        return sum + Math.max(0, toCents(i.amount) - lineDiscountCents);
    }, 0);
    const discountCents = typeof discount === 'number' && Number.isFinite(discount) && discount > 0 ? toCents(discount) : 0;
    const depositCents = typeof deposit === 'number' && Number.isFinite(deposit) && deposit > 0 ? toCents(deposit) : 0;
    const groups = new Map();
    for (const line of usable) {
        if (!line.categoryId)
            continue;
        const group = groups.get(line.categoryId) ?? {
            categoryName: line.categoryName ?? '',
            cents: 0,
            itemIndexes: [],
        };
        const amountCents = toCents(line.amount);
        const lineDiscountCents = line.lineDiscount ? toCents(line.lineDiscount) : 0;
        const netCents = Math.max(0, amountCents - lineDiscountCents);
        group.cents += netCents;
        group.itemIndexes.push(line.index);
        groups.set(line.categoryId, group);
    }
    const depositSplit = depositCents > 0 && depositGroup
        ? { categoryId: depositGroup.categoryId, categoryName: depositGroup.categoryName, cents: depositCents }
        : null;
    if (groups.size + (depositSplit ? 1 : 0) < 2)
        return [];
    const ordered = Array.from(groups.entries())
        .map(([categoryId, group]) => ({ categoryId, ...group }))
        .sort((a, b) => b.cents - a.cents || a.categoryId.localeCompare(b.categoryId));
    if (discountCents > 0 && netItemsCents > 0) {
        for (const group of ordered) {
            group.cents -= Math.round((group.cents / netItemsCents) * discountCents);
        }
        if (ordered.some((group) => group.cents <= 0))
            return [];
    }
    const assignedCents = ordered.reduce((sum, g) => sum + g.cents, 0);
    const residual = totalCents - assignedCents - (depositSplit?.cents ?? 0);
    ordered[0].cents += residual;
    if (ordered[0].cents <= 0)
        return [];
    const all = depositSplit
        ? [...ordered, { ...depositSplit, itemIndexes: [] }]
        : ordered;
    all.sort((a, b) => b.cents - a.cents || a.categoryId.localeCompare(b.categoryId));
    const splits = all.map((group) => ({
        categoryId: group.categoryId,
        categoryName: group.categoryName,
        amount: fromCents(group.cents),
        percentage: Math.round((group.cents / totalCents) * 10000) / 100,
        itemIndexes: group.itemIndexes,
    }));
    const percentageDrift = 100 - splits.reduce((sum, s) => sum + s.percentage, 0);
    splits[0].percentage = Math.round((splits[0].percentage + percentageDrift) * 100) / 100;
    return splits;
}
function rescaleSplits(splits, total) {
    if (!Number.isFinite(total) || total <= 0)
        return [];
    if (splits.length === 0)
        return [];
    const totalCents = toCents(total);
    const shares = splits
        .map((split) => ({ categoryId: split.categoryId, cents: toCents(split.amount) }))
        .filter((share) => Number.isFinite(share.cents));
    const previousCents = shares.reduce((sum, share) => sum + share.cents, 0);
    if (previousCents <= 0)
        return [];
    const ordered = shares.sort((a, b) => b.cents - a.cents || a.categoryId.localeCompare(b.categoryId));
    const scaled = ordered.map((share, index) => ({
        categoryId: share.categoryId,
        cents: index === 0 ? 0 : Math.round((share.cents * totalCents) / previousCents),
    }));
    const allButLargest = scaled.slice(1).reduce((sum, share) => sum + share.cents, 0);
    scaled[0].cents = totalCents - allButLargest;
    if (scaled[0].cents <= 0)
        return [];
    const result = scaled.map((share) => ({
        categoryId: share.categoryId,
        amount: fromCents(share.cents),
        percentage: Math.round((share.cents / totalCents) * 10000) / 100,
    }));
    const percentageDrift = 100 - result.reduce((sum, share) => sum + share.percentage, 0);
    result[0].percentage = Math.round((result[0].percentage + percentageDrift) * 100) / 100;
    return result;
}
//# sourceMappingURL=receipt-category-split.js.map