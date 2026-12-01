"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveAttributionMode = resolveAttributionMode;
exports.childAmounts = childAmounts;
exports.childCostSummary = childCostSummary;
exports.benefitCoverage = benefitCoverage;
exports.isChildBenefitDescription = isChildBenefitDescription;
exports.carryChildAttribution = carryChildAttribution;
exports.normalizeProductKey = normalizeProductKey;
const toCents = (amount) => Math.round(amount * 100);
const fromCents = (cents) => Math.round(cents) / 100;
const positive = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0;
function resolveAttributionMode(links, items) {
    if (items.some((i) => i.childId))
        return 'lines';
    if (links.length > 0)
        return 'whole';
    return 'none';
}
function childAmounts(expense, links, items) {
    if (expense.isSplitReceivable || expense.isPlanned)
        return [];
    if (!Number.isFinite(expense.amount) || expense.amount <= 0)
        return [];
    const myLinks = links.filter((l) => l.expenseId === expense.id);
    const myItems = items.filter((i) => i.expenseId === expense.id);
    const mode = resolveAttributionMode(myLinks, myItems);
    if (mode === 'none')
        return [];
    if (mode === 'whole') {
        const shares = myLinks.filter((l) => Number.isFinite(l.share) && l.share > 0);
        if (shares.length === 0)
            return [];
        const sumShare = shares.reduce((s, l) => s + l.share, 0);
        const totalCents = toCents(expense.amount * Math.min(sumShare, 1));
        const rows = shares
            .map((l) => ({ childId: l.childId, cents: toCents(expense.amount * l.share) }))
            .sort((a, b) => b.cents - a.cents || a.childId.localeCompare(b.childId));
        rows[0].cents += totalCents - rows.reduce((s, r) => s + r.cents, 0);
        return rows
            .filter((r) => r.cents > 0)
            .map((r) => ({ childId: r.childId, categoryId: expense.categoryId, amount: fromCents(r.cents) }));
    }
    const groups = new Map();
    let netTotal = 0;
    for (const line of myItems) {
        if (!Number.isFinite(line.totalPrice) || line.totalPrice <= 0)
            continue;
        const net = Math.max(0, toCents(line.totalPrice) - toCents(positive(line.lineDiscount)));
        const categoryId = line.categoryId ?? expense.categoryId;
        const key = `${line.childId ?? ''}\u0000${categoryId ?? ''}`;
        const g = groups.get(key) ?? { childId: line.childId, categoryId, cents: 0 };
        g.cents += net;
        groups.set(key, g);
        netTotal += net;
    }
    const ordered = Array.from(groups.entries())
        .map(([key, g]) => ({ key, ...g }))
        .sort((a, b) => b.cents - a.cents || a.key.localeCompare(b.key));
    if (ordered.length === 0)
        return [];
    const discountCents = toCents(positive(expense.discountAmount));
    if (discountCents > 0 && netTotal > discountCents) {
        let spread = 0;
        for (const g of ordered) {
            const cut = Math.round((g.cents / netTotal) * discountCents);
            g.cents -= cut;
            spread += cut;
        }
        ordered[0].cents -= discountCents - spread;
    }
    return ordered
        .filter((g) => g.childId && g.cents > 0)
        .map((g) => ({ childId: g.childId, categoryId: g.categoryId, amount: fromCents(g.cents) }));
}
const monthKey = (date) => date.slice(0, 7);
function shiftMonth(year, month0, delta) {
    const d = new Date(Date.UTC(year, month0 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
function childCostSummary(input) {
    const { childId, expenses, links, items, convert, now } = input;
    const nowYear = now.getFullYear();
    const nowMonth0 = now.getMonth();
    const nowKey = shiftMonth(nowYear, nowMonth0, 0);
    const yearPrefix = `${nowYear}-`;
    let fxApproximate = false;
    let total = 0;
    let yearTotal = 0;
    let firstMonth = null;
    const byMonth = new Map();
    const byCategory = new Map();
    for (const expense of expenses) {
        for (const part of childAmounts(expense, links, items)) {
            if (part.childId !== childId)
                continue;
            const converted = convert(part.amount, expense.currencyCode);
            if (converted === null || !Number.isFinite(converted)) {
                fxApproximate = true;
                continue;
            }
            const m = monthKey(expense.date);
            byMonth.set(m, (byMonth.get(m) ?? 0) + converted);
            total += converted;
            if (firstMonth === null || m < firstMonth)
                firstMonth = m;
            if (m.startsWith(yearPrefix)) {
                yearTotal += converted;
                const ck = part.categoryId ?? '';
                const row = byCategory.get(ck) ?? { categoryId: part.categoryId, amount: 0 };
                row.amount += converted;
                byCategory.set(ck, row);
            }
        }
    }
    let averagePerMonth = 0;
    if (firstMonth !== null) {
        const [fy, fm] = firstMonth.split('-').map(Number);
        const span = Math.max(1, (nowYear - fy) * 12 + (nowMonth0 + 1 - fm) + 1);
        averagePerMonth = total / span;
    }
    const months = [];
    for (let i = 11; i >= 0; i--) {
        const m = shiftMonth(nowYear, nowMonth0, -i);
        months.push({ month: m, amount: fromCents(toCents(byMonth.get(m) ?? 0)) });
    }
    return {
        monthTotal: fromCents(toCents(byMonth.get(nowKey) ?? 0)),
        yearTotal: fromCents(toCents(yearTotal)),
        averagePerMonth: fromCents(toCents(averagePerMonth)),
        byCategory: Array.from(byCategory.values())
            .map((r) => ({ categoryId: r.categoryId, amount: fromCents(toCents(r.amount)) }))
            .sort((a, b) => b.amount - a.amount),
        months,
        fxApproximate,
    };
}
function benefitCoverage(input) {
    const { childId, incomes, spending, from, to, convert } = input;
    const largestByMonth = new Map();
    for (const inc of incomes) {
        if (inc.childBenefitChildId !== childId || inc.isSplitReceivable)
            continue;
        const day = inc.date.slice(0, 10);
        if (day < from || day > to)
            continue;
        const converted = convert(inc.amount, inc.currencyCode);
        if (converted === null || !Number.isFinite(converted) || converted <= 0)
            continue;
        const m = monthKey(day);
        largestByMonth.set(m, Math.max(largestByMonth.get(m) ?? 0, converted));
    }
    let benefit = 0;
    for (const v of largestByMonth.values())
        benefit += v;
    return {
        benefit: fromCents(toCents(benefit)),
        spending,
        percent: spending > 0 ? Math.round((benefit / spending) * 1000) / 10 : null,
    };
}
const fold = (s) => s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
function isChildBenefitDescription(description) {
    if (!description)
        return false;
    const d = fold(description);
    return (/(^|[^\d])800\s*(\+|plus)/.test(d) ||
        /rodzina\s+800(?!\d)/.test(d) ||
        /swiadczenie\s+wychowawcze/.test(d));
}
function carryChildAttribution(oldItems, newItems, normalize) {
    const pool = new Map();
    let attributed = 0;
    for (const old of oldItems) {
        if (!old.childId)
            continue;
        attributed++;
        const key = normalize(old.canonicalName ?? old.description);
        const list = pool.get(key) ?? [];
        list.push(old.childId);
        pool.set(key, list);
    }
    let matched = 0;
    const childIds = newItems.map((n) => {
        const hit = pool.get(normalize(n.canonicalName ?? n.description))?.shift();
        if (hit) {
            matched++;
            return hit;
        }
        return null;
    });
    return { childIds, lost: attributed - matched };
}
function normalizeProductKey(name) {
    return (name ?? '')
        .toLowerCase()
        .replace(/ł/g, 'l')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^\p{L}\p{N}]/gu, '');
}
//# sourceMappingURL=child-attribution.js.map