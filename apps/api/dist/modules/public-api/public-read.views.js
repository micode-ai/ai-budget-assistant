"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listConnectedAccounts = listConnectedAccounts;
exports.readPublicExpenseList = readPublicExpenseList;
exports.readPublicExpense = readPublicExpense;
exports.readPublicIncomeList = readPublicIncomeList;
exports.readPublicIncome = readPublicIncome;
exports.readPublicCategoryList = readPublicCategoryList;
exports.readPublicBudgetList = readPublicBudgetList;
exports.readPublicBudget = readPublicBudget;
const oauth_grant_accounts_util_1 = require("../oauth/oauth-grant-accounts.util");
const public_budget_mapper_1 = require("./mappers/public-budget.mapper");
const public_expense_mapper_1 = require("./mappers/public-expense.mapper");
const public_income_mapper_1 = require("./mappers/public-income.mapper");
const public_budgets_query_1 = require("./public-budgets.query");
const public_categories_query_1 = require("./public-categories.query");
const public_encryption_fields_1 = require("./public-encryption-fields");
const public_api_error_1 = require("./public-api-error");
const public_expenses_query_1 = require("./public-expenses.query");
const public_incomes_query_1 = require("./public-incomes.query");
async function listConnectedAccounts(prisma, grantId, userId, scopes) {
    const states = await (0, oauth_grant_accounts_util_1.loadGrantAccountStates)(prisma, grantId, userId);
    return {
        data: states.map((s) => {
            const { active, reason } = (0, oauth_grant_accounts_util_1.grantAccountStatus)(s);
            const hidden = s.role === null;
            return {
                id: s.id,
                name: hidden ? null : s.name,
                type: hidden ? null : s.type,
                base_currency: hidden ? null : s.currencyCode,
                access: (0, oauth_grant_accounts_util_1.grantAccountAccess)(s, scopes),
                active,
                reason,
            };
        }),
    };
}
async function readPublicExpenseList(prisma, accountId, tier, q) {
    if (tier >= 1 && (q.merchant !== undefined || q.search !== undefined)) {
        throw new public_api_error_1.PublicApiError(403, 'account_encrypted', 'This account is end-to-end encrypted: merchant and search filters are not available.', { fields: ['merchant', 'search'].filter((f) => q[f] !== undefined) });
    }
    const page = await (0, public_expenses_query_1.listPublicExpenses)(prisma, accountId, q);
    return {
        data: page.rows.map((r) => (0, public_expense_mapper_1.toPublicExpense)(r, { encryptionTier: tier, includeItems: false })),
        next_cursor: page.nextCursor,
        has_more: page.hasMore,
    };
}
async function readPublicExpense(prisma, accountId, tier, id) {
    const row = await (0, public_expenses_query_1.getPublicExpense)(prisma, accountId, id);
    return (0, public_expense_mapper_1.toPublicExpense)(row, { encryptionTier: tier, includeItems: true });
}
async function readPublicIncomeList(prisma, accountId, tier, q) {
    if (tier >= 1 && q.search !== undefined) {
        throw new public_api_error_1.PublicApiError(403, 'account_encrypted', 'This account is end-to-end encrypted: the search filter is not available.', {
            fields: ['search'],
        });
    }
    const page = await (0, public_incomes_query_1.listPublicIncomes)(prisma, accountId, q);
    return {
        data: page.rows.map((r) => (0, public_income_mapper_1.toPublicIncome)(r, { encryptionTier: tier })),
        next_cursor: page.nextCursor,
        has_more: page.hasMore,
    };
}
async function readPublicIncome(prisma, accountId, tier, id) {
    const row = await (0, public_incomes_query_1.getPublicIncome)(prisma, accountId, id);
    return (0, public_income_mapper_1.toPublicIncome)(row, { encryptionTier: tier });
}
async function readPublicCategoryList(prisma, accountId, tier, type) {
    const rows = await (0, public_categories_query_1.listPublicCategories)(prisma, accountId, type);
    const encrypted = tier >= 1;
    return {
        data: rows.map((c) => ({
            id: c.id,
            name: encrypted ? null : c.name,
            parent_id: c.parentId ?? null,
            icon: c.icon ?? null,
            color: c.color ?? null,
            type: c.type,
            encrypted_fields: encrypted ? [...public_encryption_fields_1.CATEGORY_TIER1_ENCRYPTED_FIELDS] : [],
        })),
    };
}
async function readPublicBudgetList(budgets, accountId, tier) {
    const rows = await (0, public_budgets_query_1.listPublicBudgets)(budgets, accountId);
    return { data: rows.map((r) => (0, public_budget_mapper_1.toPublicBudget)(r, { encryptionTier: tier })) };
}
async function readPublicBudget(prisma, budgets, accountId, tier, id) {
    const row = await (0, public_budgets_query_1.getPublicBudget)(prisma, budgets, accountId, id);
    return (0, public_budget_mapper_1.toPublicBudget)(row, { encryptionTier: tier });
}
//# sourceMappingURL=public-read.views.js.map