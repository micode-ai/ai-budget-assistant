"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildChartSvg = buildChartSvg;
const budgets_svg_1 = require("./budgets.svg");
const category_trends_svg_1 = require("./category-trends.svg");
const by_category_svg_1 = require("./by-category.svg");
const income_vs_expense_svg_1 = require("./income-vs-expense.svg");
const month_vs_month_svg_1 = require("./month-vs-month.svg");
const safe_to_spend_svg_1 = require("./safe-to-spend.svg");
const spending_calendar_svg_1 = require("./spending-calendar.svg");
const spending_period_svg_1 = require("./spending-period.svg");
const top_merchants_svg_1 = require("./top-merchants.svg");
const upcoming_charges_svg_1 = require("./upcoming-charges.svg");
const member_split_svg_1 = require("./member-split.svg");
const goals_debts_svg_1 = require("./goals-debts.svg");
function buildChartSvg(data, ctx) {
    switch (data.kind) {
        case 'spending_period':
            return (0, spending_period_svg_1.buildSpendingPeriodSvg)(data, ctx);
        case 'month_vs_month':
            return (0, month_vs_month_svg_1.buildMonthVsMonthSvg)(data, ctx);
        case 'by_category':
            return (0, by_category_svg_1.buildByCategorySvg)(data, ctx);
        case 'budgets':
            return (0, budgets_svg_1.buildBudgetsSvg)(data, ctx);
        case 'safe_to_spend':
            return (0, safe_to_spend_svg_1.buildSafeToSpendSvg)(data, ctx);
        case 'income_vs_expense':
            return (0, income_vs_expense_svg_1.buildIncomeVsExpenseSvg)(data, ctx);
        case 'top_merchants':
            return (0, top_merchants_svg_1.buildTopMerchantsSvg)(data, ctx);
        case 'spending_calendar':
            return (0, spending_calendar_svg_1.buildSpendingCalendarSvg)(data, ctx);
        case 'category_trends':
            return (0, category_trends_svg_1.buildCategoryTrendsSvg)(data, ctx);
        case 'upcoming_charges':
            return (0, upcoming_charges_svg_1.buildUpcomingChargesSvg)(data, ctx);
        case 'member_split':
            return (0, member_split_svg_1.buildMemberSplitSvg)(data, ctx);
        case 'goals_debts':
            return (0, goals_debts_svg_1.buildGoalsDebtsSvg)(data, ctx);
        default: {
            const unreachable = data;
            throw new Error(`Unknown chart kind: ${JSON.stringify(unreachable)}`);
        }
    }
}
//# sourceMappingURL=index.js.map