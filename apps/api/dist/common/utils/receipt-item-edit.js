"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseItemEditCommand = parseItemEditCommand;
exports.applyItemEditCommand = applyItemEditCommand;
exports.seedItemGroups = seedItemGroups;
exports.recomputeSplits = recomputeSplits;
const receipt_category_split_1 = require("./receipt-category-split");
const PROPOSED_PREFIX = 'proposed:';
const groupKey = (categoryId, categoryName) => categoryId ?? (categoryName ? `${PROPOSED_PREFIX}${categoryName}` : null);
const MONEY = '\\d+(?:[.,]\\d{1,2})?';
const SET_PRICE_RE = new RegExp(`^(\\d+)\\s*=\\s*(${MONEY})$`);
const RENAME_RE = /^(\d+)\s*:\s*(.+)$/;
const REMOVE_RE = /^(\d+)\s*-\s*$/;
const ADD_RE = new RegExp(`^\\+\\s*(.+?)\\s+(${MONEY})\\s*$`);
const SET_TOTAL_RE = new RegExp(`^(?:total\\s*)?=\\s*(${MONEY})$`, 'i');
function parseMoney(raw) {
    const normalized = raw.trim().replace(',', '.');
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized))
        return null;
    const value = Number(normalized);
    return Number.isFinite(value) ? value : null;
}
const round2 = (value) => Math.round(value * 100) / 100;
function parseItemEditCommand(text) {
    const input = (text ?? '').trim();
    if (!input)
        return null;
    const total = SET_TOTAL_RE.exec(input);
    if (total) {
        const amount = parseMoney(total[1]);
        return amount === null ? null : { kind: 'setTotal', amount };
    }
    const price = SET_PRICE_RE.exec(input);
    if (price) {
        const amount = parseMoney(price[2]);
        return amount === null ? null : { kind: 'setPrice', index: Number(price[1]), amount };
    }
    const remove = REMOVE_RE.exec(input);
    if (remove)
        return { kind: 'remove', index: Number(remove[1]) };
    const rename = RENAME_RE.exec(input);
    if (rename)
        return { kind: 'rename', index: Number(rename[1]), description: rename[2] };
    const add = ADD_RE.exec(input);
    if (add) {
        const amount = parseMoney(add[2]);
        return amount === null ? null : { kind: 'add', description: add[1].trim(), amount };
    }
    return null;
}
function applyItemEditCommand(items, total, command) {
    if (command.kind === 'setTotal') {
        if (command.amount <= 0)
            return { ok: false, error: 'invalid_amount' };
        return { ok: true, items, total: command.amount };
    }
    if (command.kind === 'add') {
        if (command.amount <= 0)
            return { ok: false, error: 'invalid_amount' };
        const description = command.description.trim();
        if (!description)
            return { ok: false, error: 'empty_description' };
        const added = {
            description,
            quantity: 1,
            unitPrice: command.amount,
            totalPrice: command.amount,
        };
        return { ok: true, items: [...items, added], total };
    }
    const position = command.index - 1;
    if (!Number.isInteger(position) || position < 0 || position >= items.length) {
        return { ok: false, error: 'no_such_line' };
    }
    const target = items[position];
    if (command.kind === 'remove') {
        return { ok: true, items: items.filter((_, i) => i !== position), total };
    }
    if (command.kind === 'setPrice') {
        if (command.amount <= 0)
            return { ok: false, error: 'invalid_amount' };
        const quantity = target.quantity && target.quantity > 0 ? target.quantity : 1;
        const replaced = {
            ...target,
            totalPrice: command.amount,
            unitPrice: round2(command.amount / quantity),
        };
        return { ok: true, items: items.map((it, i) => (i === position ? replaced : it)), total };
    }
    const description = command.description.trim();
    if (!description)
        return { ok: false, error: 'empty_description' };
    const renamed = { ...target, description, canonicalName: undefined };
    return { ok: true, items: items.map((it, i) => (i === position ? renamed : it)), total };
}
function seedItemGroups(items, splits) {
    if (splits.length === 0)
        return items.map((item) => ({ ...item }));
    const byIndex = new Map();
    for (const split of splits) {
        for (const index of split.itemIndexes)
            byIndex.set(index, split);
    }
    return items.map((item, index) => {
        const split = byIndex.get(index);
        if (!split)
            return { ...item };
        return { ...item, categoryId: split.categoryId, categoryName: split.categoryName };
    });
}
function recomputeSplits(params) {
    const { items, total, discount, deposit, existing } = params;
    const names = new Map();
    for (const split of existing) {
        const key = groupKey(split.categoryId, split.categoryName);
        if (key)
            names.set(key, split.categoryName);
    }
    const depositGroup = existing.find((split) => split.itemIndexes.length === 0) ?? null;
    const depositKey = depositGroup
        ? groupKey(depositGroup.categoryId, depositGroup.categoryName)
        : null;
    const built = (0, receipt_category_split_1.buildCategorySplits)({
        items: items.map((item, index) => {
            const key = groupKey(item.categoryId, item.categoryName);
            return {
                index,
                amount: item.totalPrice,
                categoryId: key,
                categoryName: key ? names.get(key) ?? item.categoryName ?? null : null,
            };
        }),
        total,
        discount,
        deposit,
        depositGroup: depositGroup && depositKey
            ? { categoryId: depositKey, categoryName: depositGroup.categoryName }
            : null,
        config: { tolerancePct: 100 },
    });
    return built.map((split) => split.categoryId.startsWith(PROPOSED_PREFIX) ? { ...split, categoryId: null } : split);
}
//# sourceMappingURL=receipt-item-edit.js.map