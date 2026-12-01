"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TIER1_ENCRYPTED_FIELDS = void 0;
exports.toPublicExpense = toPublicExpense;
const public_encryption_fields_1 = require("../public-encryption-fields");
exports.TIER1_ENCRYPTED_FIELDS = public_encryption_fields_1.EXPENSE_TIER1_ENCRYPTED_FIELDS;
const money = (d) => d.toFixed(2);
const moneyOrNull = (d) => (d === null ? null : money(d));
const dateOnly = (d) => d.toISOString().slice(0, 10);
function toPublicExpense(row, opts) {
    const encrypted = opts.encryptionTier >= 1;
    const text = (v) => (encrypted ? null : v);
    const out = {
        id: row.id,
        amount: money(row.amount),
        currency: row.currencyCode,
        date: dateOnly(row.date),
        time: row.time ?? null,
        category_id: row.categoryId,
        description: text(row.description),
        merchant: text(row.merchant),
        notes: text(row.notes),
        location: toLocation(row, encrypted),
        tags: row.expenseTags.map(({ tag }) => ({ id: tag.id, name: text(tag.name) })),
        project: row.projectExpenses[0] ? { id: row.projectExpenses[0].project.id, name: text(row.projectExpenses[0].project.name) } : null,
        category_splits: row.categorySplits.map((s) => ({ category_id: s.categoryId, amount: money(s.amount) })),
        discount_amount: moneyOrNull(row.discountAmount),
        deposit_amount: moneyOrNull(row.depositAmount),
        is_debt: row.isDebt,
        is_debt_repayment: row.isDebtRepayment,
        is_split_receivable: row.isSplitReceivable,
        is_recurring: row.isRecurring,
        source: row.source,
        created_by_app: row.createdByOAuthClient ? { id: row.createdByOAuthClient.clientId, name: row.createdByOAuthClient.name } : null,
        created_by_user: { id: row.userId, name: row.user.name },
        has_receipt: row.hasReceipt,
        encrypted_fields: encrypted ? [...exports.TIER1_ENCRYPTED_FIELDS] : [],
        created_at: row.createdAt.toISOString(),
        updated_at: row.updatedAt.toISOString(),
    };
    if (opts.includeItems) {
        return insertItems(out, (row.items ?? []).map((i) => toPublicItem(i, encrypted)));
    }
    return out;
}
function toPublicItem(i, encrypted) {
    return {
        id: i.id,
        description: encrypted ? null : i.description,
        quantity: i.quantity.toFixed(3),
        unit_price: money(i.unitPrice),
        total_price: money(i.totalPrice),
        line_discount: money(i.lineDiscount),
        category_id: i.categoryId,
    };
}
function toLocation(row, encrypted) {
    if (row.locationLat === null || row.locationLng === null)
        return null;
    const lat = row.locationLat.toNumber();
    const lng = row.locationLng.toNumber();
    if (lat === 0 && lng === 0)
        return null;
    return { lat, lng, name: encrypted ? null : row.locationName };
}
function insertItems(out, items) {
    const ordered = {};
    for (const [k, v] of Object.entries(out)) {
        if (k === 'discount_amount')
            ordered.items = items;
        ordered[k] = v;
    }
    return ordered;
}
//# sourceMappingURL=public-expense.mapper.js.map