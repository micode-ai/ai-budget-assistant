"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ANALYTICS_BY_CATEGORY_TIER1_ENCRYPTED_FIELDS = exports.BUDGET_TIER1_ENCRYPTED_FIELDS = exports.INCOME_TIER1_ENCRYPTED_FIELDS = exports.CATEGORY_TIER1_ENCRYPTED_FIELDS = exports.EXPENSE_TIER1_ENCRYPTED_FIELDS = exports.PUBLIC_TIER1_FIELDS = void 0;
exports.PUBLIC_TIER1_FIELDS = {
    expense: {
        nulled: { description: 'description', notes: 'notes', merchant: 'merchant', locationName: 'location.name' },
        notExposed: ['receiptUrl', 'receiptImageBase64', 'debtContactName'],
    },
    income: {
        nulled: { description: 'description', notes: 'notes' },
        notExposed: ['debtContactName'],
    },
    budget: {
        nulled: { name: 'name' },
        notExposed: [],
    },
    expense_item: {
        nulled: { description: 'items.description' },
        notExposed: [],
    },
    tag: {
        nulled: { name: 'tags.name' },
        notExposed: [],
    },
    project: {
        nulled: { name: 'project.name' },
        notExposed: ['description'],
    },
    category: {
        nulled: { name: 'name' },
        notExposed: [],
    },
};
exports.EXPENSE_TIER1_ENCRYPTED_FIELDS = [
    ...Object.values(exports.PUBLIC_TIER1_FIELDS.expense.nulled),
    ...Object.values(exports.PUBLIC_TIER1_FIELDS.expense_item.nulled),
    ...Object.values(exports.PUBLIC_TIER1_FIELDS.tag.nulled),
    ...Object.values(exports.PUBLIC_TIER1_FIELDS.project.nulled),
];
exports.CATEGORY_TIER1_ENCRYPTED_FIELDS = Object.values(exports.PUBLIC_TIER1_FIELDS.category.nulled);
exports.INCOME_TIER1_ENCRYPTED_FIELDS = [
    ...Object.values(exports.PUBLIC_TIER1_FIELDS.income.nulled),
    'category.name',
    ...Object.values(exports.PUBLIC_TIER1_FIELDS.tag.nulled),
    ...Object.values(exports.PUBLIC_TIER1_FIELDS.project.nulled),
];
exports.BUDGET_TIER1_ENCRYPTED_FIELDS = [
    ...Object.values(exports.PUBLIC_TIER1_FIELDS.budget.nulled),
    'allocations.category_name',
];
exports.ANALYTICS_BY_CATEGORY_TIER1_ENCRYPTED_FIELDS = Object.values(exports.PUBLIC_TIER1_FIELDS.category.nulled).map((field) => `category_${field}`);
//# sourceMappingURL=public-encryption-fields.js.map