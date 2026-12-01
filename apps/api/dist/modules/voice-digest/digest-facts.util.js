"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assembleDigestFacts = assembleDigestFacts;
function isFiniteNumber(v) {
    return v !== null && Number.isFinite(v);
}
function roundToInteger(v) {
    return Math.round(v);
}
function normalizeNegativeZero(v) {
    if (v === 0 && Object.is(v, -0)) {
        return 0;
    }
    return v;
}
function median(nums) {
    const sorted = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 0) {
        return (sorted[mid - 1] + sorted[mid]) / 2;
    }
    return sorted[mid];
}
function assembleDigestFacts(i) {
    if (!isFiniteNumber(i.weekTotal) || i.weekTotal <= 0) {
        return null;
    }
    const activeWeeks = i.priorWeekTotals.filter((w) => isFiniteNumber(w) && w > 0);
    let usualWeek = null;
    let changePct = null;
    let topRise = null;
    if (activeWeeks.length >= 4) {
        usualWeek = roundToInteger(median(activeWeeks));
        if (usualWeek <= 0) {
            usualWeek = null;
            changePct = null;
            topRise = null;
        }
        else {
            changePct = normalizeNegativeZero(roundToInteger(((i.weekTotal / usualWeek - 1) * 100)));
        }
    }
    if (usualWeek !== null && topRise === null) {
        const threshold5Percent = usualWeek * 0.05;
        let maxRise = 0;
        let maxCategory = null;
        for (const catUsual of i.categoryUsual) {
            if (!isFiniteNumber(catUsual.total) || catUsual.total < threshold5Percent) {
                continue;
            }
            const catWeek = i.categoryWeek.find((c) => c.name === catUsual.name);
            if (!catWeek || !isFiniteNumber(catWeek.total)) {
                continue;
            }
            const minWeekThreshold = catUsual.total * 1.2;
            if (catWeek.total < minWeekThreshold) {
                continue;
            }
            const changePctForCat = normalizeNegativeZero(roundToInteger((catWeek.total / catUsual.total - 1) * 100));
            if (changePctForCat > maxRise) {
                maxRise = changePctForCat;
                maxCategory = catUsual.name;
            }
        }
        if (maxCategory !== null) {
            topRise = { category: maxCategory, changePct: maxRise };
        }
    }
    const safeToSpendRounded = i.safeToSpendToday !== null && isFiniteNumber(i.safeToSpendToday)
        ? roundToInteger(i.safeToSpendToday)
        : null;
    const shieldItemRounded = i.shieldItem && isFiniteNumber(i.shieldItem.monthlyChangePct)
        ? {
            name: i.shieldItem.name,
            monthlyChangePct: normalizeNegativeZero(roundToInteger(i.shieldItem.monthlyChangePct)),
        }
        : null;
    const restockCapped = i.restockNames.slice(0, 3);
    const realChangePctRounded = i.realChangePct !== null && isFiniteNumber(i.realChangePct)
        ? normalizeNegativeZero(roundToInteger(i.realChangePct))
        : null;
    return {
        currency: i.currency,
        weekTotal: roundToInteger(i.weekTotal),
        usualWeek,
        changePct,
        topRise,
        safeToSpendToday: safeToSpendRounded,
        daysToIncome: i.daysToIncome,
        shieldItem: shieldItemRounded,
        restock: restockCapped,
        realChangePct: realChangePctRounded,
    };
}
//# sourceMappingURL=digest-facts.util.js.map