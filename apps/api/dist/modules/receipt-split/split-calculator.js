"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveItemSplit = resolveItemSplit;
exports.resolveEqualSplit = resolveEqualSplit;
exports.reassignSplitItem = reassignSplitItem;
exports.allocateItemShares = allocateItemShares;
function clampBp(value) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        return 0;
    return Math.min(10000, Math.max(0, value));
}
function resolveItemSplit(items, assignments, billTotal, discountAmount = 0) {
    const claimantCountByItem = new Map();
    for (const assignment of assignments) {
        for (const itemId of assignment.itemIds) {
            claimantCountByItem.set(itemId, (claimantCountByItem.get(itemId) ?? 0) + 1);
        }
    }
    const netPriceCentsById = new Map();
    for (const item of items) {
        const grossCents = Math.round(item.totalPrice * 100);
        const lineDiscountCents = Math.round((item.lineDiscount ?? 0) * 100);
        const netCents = grossCents - lineDiscountCents;
        netPriceCentsById.set(item.id, Math.max(0, netCents));
    }
    const handSplitItems = new Set();
    for (const assignment of assignments) {
        for (const itemId of Object.keys(assignment.itemShareBp ?? {})) {
            handSplitItems.add(itemId);
        }
    }
    const participantCentsTotals = new Map();
    for (const assignment of assignments) {
        if (!participantCentsTotals.has(assignment.participantId)) {
            participantCentsTotals.set(assignment.participantId, 0);
        }
        for (const itemId of assignment.itemIds) {
            const netPriceCents = netPriceCentsById.get(itemId);
            if (netPriceCents === undefined)
                continue;
            const claimants = claimantCountByItem.get(itemId) ?? 1;
            const fraction = handSplitItems.has(itemId)
                ? clampBp(assignment.itemShareBp?.[itemId]) / 10000
                : 1 / claimants;
            const current = participantCentsTotals.get(assignment.participantId) ?? 0;
            participantCentsTotals.set(assignment.participantId, current + netPriceCents * fraction);
        }
    }
    const linesSumNetCents = [...netPriceCentsById.values()].reduce((sum, c) => sum + c, 0);
    const basketDiscountCents = Math.round(discountAmount * 100);
    const discountFactor = basketDiscountCents > 0 && linesSumNetCents > 0 && basketDiscountCents < linesSumNetCents
        ? (linesSumNetCents - basketDiscountCents) / linesSumNetCents
        : 1;
    const shares = [];
    let participantCentsSum = 0;
    for (const [participantId, cents] of participantCentsTotals) {
        const flooredCents = Math.floor(cents * discountFactor);
        shares.push({ participantId, amount: flooredCents / 100 });
        participantCentsSum += flooredCents;
    }
    const billTotalCents = Math.round(billTotal * 100);
    const ownShare = (billTotalCents - participantCentsSum) / 100;
    return { shares, ownShare };
}
function resolveEqualSplit(participantIds, billTotal) {
    const headCount = participantIds.length + 1;
    const billTotalCents = Math.round(billTotal * 100);
    const perHeadCents = Math.floor(billTotalCents / headCount);
    const shares = participantIds.map((participantId) => ({
        participantId,
        amount: perHeadCents / 100,
    }));
    const participantCentsSum = perHeadCents * participantIds.length;
    const ownShare = (billTotalCents - participantCentsSum) / 100;
    return { shares, ownShare };
}
function reassignSplitItem(items, current, itemId, newClaimantIds, billTotal, discountAmount = 0) {
    const claimantSet = new Set(newClaimantIds);
    const assignments = current.map((p) => {
        const withoutTarget = p.itemIds.filter((id) => id !== itemId);
        const itemIds = claimantSet.has(p.participantId) ? [...withoutTarget, itemId] : withoutTarget;
        return { participantId: p.participantId, itemIds };
    });
    return { assignments, result: resolveItemSplit(items, assignments, billTotal, discountAmount) };
}
function allocateItemShares(lines, totalAmount) {
    const totalCents = Math.round(totalAmount * 100);
    const weighted = lines.map((line) => {
        const sharedWith = line.claimantCount >= 1 ? Math.floor(line.claimantCount) : 1;
        const hasShare = typeof line.shareBp === 'number' && Number.isFinite(line.shareBp);
        const fraction = hasShare
            ? Math.min(10000, Math.max(0, line.shareBp)) / 10000
            : 1 / sharedWith;
        const lineGrossCents = Math.round(line.totalPrice * 100);
        const lineDiscountCents = Math.round((line.lineDiscount ?? 0) * 100);
        const lineNetCents = Math.max(0, lineGrossCents - lineDiscountCents);
        return {
            id: line.id,
            sharedWith,
            shareBp: hasShare ? Math.min(10000, Math.max(0, line.shareBp)) : undefined,
            weight: lineNetCents * fraction,
        };
    });
    const weightSum = weighted.reduce((sum, w) => sum + w.weight, 0);
    const cap = weightSum > 0 ? Math.min(1, totalCents / weightSum) : 0;
    const exact = weighted.map((w) => ({ ...w, cents: w.weight * cap }));
    const allocated = exact.map((entry) => Math.floor(entry.cents));
    const flooredSum = allocated.reduce((sum, cents) => sum + cents, 0);
    const rawLeftover = totalCents - flooredSum;
    let leftover = rawLeftover < exact.length ? rawLeftover : 0;
    const byRemainder = exact
        .map((entry, index) => ({ index, remainder: entry.cents - Math.floor(entry.cents) }))
        .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    for (const { index } of byRemainder) {
        if (leftover <= 0)
            break;
        allocated[index] += 1;
        leftover -= 1;
    }
    return exact.map((entry, index) => ({
        id: entry.id,
        amount: allocated[index] / 100,
        sharedWith: entry.sharedWith,
        shareBp: entry.shareBp,
    }));
}
//# sourceMappingURL=split-calculator.js.map