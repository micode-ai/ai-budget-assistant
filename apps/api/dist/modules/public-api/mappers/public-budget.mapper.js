"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toPublicBudget = toPublicBudget;
const public_encryption_fields_1 = require("../public-encryption-fields");
const money = (n) => n.toFixed(2);
function periodDay(d, period) {
    if (period === 'custom')
        return d.toISOString().slice(0, 10);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function toPublicBudget(row, opts) {
    const encrypted = opts.encryptionTier >= 1;
    const text = (v) => (encrypted ? null : v);
    const p = row.progress;
    return {
        id: row.id,
        name: text(row.name),
        amount: row.amount.toFixed(2),
        currency: row.currencyCode,
        period: row.period,
        start_date: row.startDate.toISOString().slice(0, 10),
        end_date: row.endDate ? row.endDate.toISOString().slice(0, 10) : null,
        alert_threshold: row.alertThreshold,
        is_active: row.isActive,
        allocations: row.categoryAllocations.map((a) => ({
            category_id: a.categoryId,
            category_name: text(a.category?.name ?? null),
            amount: a.amount.toFixed(2),
        })),
        progress: {
            period_start: periodDay(p.periodStart, row.period),
            period_end: periodDay(p.periodEnd, row.period),
            spent: money(p.spent),
            remaining: money(p.remaining),
            percent_used: Math.round(p.percentageUsed * 10) / 10,
            projected_total: money(p.projectedTotal),
        },
        encrypted_fields: encrypted ? [...public_encryption_fields_1.BUDGET_TIER1_ENCRYPTED_FIELDS] : [],
        created_at: row.createdAt.toISOString(),
        updated_at: row.updatedAt.toISOString(),
    };
}
//# sourceMappingURL=public-budget.mapper.js.map