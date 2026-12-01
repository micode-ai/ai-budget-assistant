"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SYNC_ENTITY_HANDLERS = exports.processTripExpenseShareChange = exports.processInvestmentTransactionChange = exports.processPortfolioHoldingChange = exports.processShoppingListItemChange = exports.processShoppingListChange = exports.processProjectChange = exports.processExpenseChildChange = exports.processChildChange = exports.processTagChange = exports.processIncomeChange = exports.processCategoryChange = exports.processBudgetChange = exports.processExpenseItemChange = exports.processExpenseChange = void 0;
const expense_handler_1 = require("./expense.handler");
Object.defineProperty(exports, "processExpenseChange", { enumerable: true, get: function () { return expense_handler_1.processExpenseChange; } });
const expense_item_handler_1 = require("./expense-item.handler");
Object.defineProperty(exports, "processExpenseItemChange", { enumerable: true, get: function () { return expense_item_handler_1.processExpenseItemChange; } });
const budget_handler_1 = require("./budget.handler");
Object.defineProperty(exports, "processBudgetChange", { enumerable: true, get: function () { return budget_handler_1.processBudgetChange; } });
const category_handler_1 = require("./category.handler");
Object.defineProperty(exports, "processCategoryChange", { enumerable: true, get: function () { return category_handler_1.processCategoryChange; } });
const income_handler_1 = require("./income.handler");
Object.defineProperty(exports, "processIncomeChange", { enumerable: true, get: function () { return income_handler_1.processIncomeChange; } });
const tag_handler_1 = require("./tag.handler");
Object.defineProperty(exports, "processTagChange", { enumerable: true, get: function () { return tag_handler_1.processTagChange; } });
const child_handler_1 = require("./child.handler");
Object.defineProperty(exports, "processChildChange", { enumerable: true, get: function () { return child_handler_1.processChildChange; } });
const expense_child_handler_1 = require("./expense-child.handler");
Object.defineProperty(exports, "processExpenseChildChange", { enumerable: true, get: function () { return expense_child_handler_1.processExpenseChildChange; } });
const project_handler_1 = require("./project.handler");
Object.defineProperty(exports, "processProjectChange", { enumerable: true, get: function () { return project_handler_1.processProjectChange; } });
const shopping_list_handler_1 = require("./shopping-list.handler");
Object.defineProperty(exports, "processShoppingListChange", { enumerable: true, get: function () { return shopping_list_handler_1.processShoppingListChange; } });
const shopping_list_item_handler_1 = require("./shopping-list-item.handler");
Object.defineProperty(exports, "processShoppingListItemChange", { enumerable: true, get: function () { return shopping_list_item_handler_1.processShoppingListItemChange; } });
const portfolio_holding_handler_1 = require("./portfolio-holding.handler");
Object.defineProperty(exports, "processPortfolioHoldingChange", { enumerable: true, get: function () { return portfolio_holding_handler_1.processPortfolioHoldingChange; } });
const investment_transaction_handler_1 = require("./investment-transaction.handler");
Object.defineProperty(exports, "processInvestmentTransactionChange", { enumerable: true, get: function () { return investment_transaction_handler_1.processInvestmentTransactionChange; } });
const trip_expense_share_handler_1 = require("./trip-expense-share.handler");
Object.defineProperty(exports, "processTripExpenseShareChange", { enumerable: true, get: function () { return trip_expense_share_handler_1.processTripExpenseShareChange; } });
exports.SYNC_ENTITY_HANDLERS = {
    expense: expense_handler_1.processExpenseChange,
    expense_item: expense_item_handler_1.processExpenseItemChange,
    budget: budget_handler_1.processBudgetChange,
    category: category_handler_1.processCategoryChange,
    income: income_handler_1.processIncomeChange,
    tag: tag_handler_1.processTagChange,
    child: child_handler_1.processChildChange,
    expense_child: expense_child_handler_1.processExpenseChildChange,
    project: project_handler_1.processProjectChange,
    portfolio_holding: portfolio_holding_handler_1.processPortfolioHoldingChange,
    investment_transaction: investment_transaction_handler_1.processInvestmentTransactionChange,
    tripExpenseShare: trip_expense_share_handler_1.processTripExpenseShareChange,
    shopping_list: shopping_list_handler_1.processShoppingListChange,
    shopping_list_item: shopping_list_item_handler_1.processShoppingListItemChange,
};
//# sourceMappingURL=index.js.map