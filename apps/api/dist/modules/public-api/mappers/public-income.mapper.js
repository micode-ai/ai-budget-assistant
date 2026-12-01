"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toPublicIncome = toPublicIncome;
const public_encryption_fields_1 = require("../public-encryption-fields");
function toPublicIncome(row, opts) {
    const encrypted = opts.encryptionTier >= 1;
    const text = (v) => (encrypted ? null : v);
    const project = row.projectIncomes[0]?.project;
    return {
        id: row.id,
        amount: row.amount.toFixed(2),
        currency: row.currencyCode,
        date: row.date.toISOString().slice(0, 10),
        description: text(row.description),
        notes: text(row.notes),
        category: row.category ? { id: row.category.id, name: text(row.category.name) } : null,
        tags: row.incomeTags.map(({ tag }) => ({ id: tag.id, name: text(tag.name) })),
        project: project ? { id: project.id, name: text(project.name) } : null,
        source: row.source,
        is_debt: row.isDebt,
        is_debt_repayment: row.isDebtRepayment,
        is_split_receivable: row.isSplitReceivable,
        is_transfer: row.linkedTransfer !== null,
        created_by_app: row.createdByOAuthClient
            ? { id: row.createdByOAuthClient.clientId, name: row.createdByOAuthClient.name }
            : null,
        encrypted_fields: encrypted ? [...public_encryption_fields_1.INCOME_TIER1_ENCRYPTED_FIELDS] : [],
        created_at: row.createdAt.toISOString(),
        updated_at: row.updatedAt.toISOString(),
    };
}
//# sourceMappingURL=public-income.mapper.js.map