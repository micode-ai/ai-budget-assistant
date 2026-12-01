import type { ChatActionResult } from '@budget/shared-types';
export declare const CHART_TYPES: readonly ["spending_period", "month_vs_month", "by_category", "budgets", "safe_to_spend", "income_vs_expense", "top_merchants", "spending_calendar", "category_trends", "upcoming_charges", "member_split", "goals_debts"];
export declare const CHART_PERIODS: readonly ["this_week", "this_month", "last_month", "last_3_months", "custom"];
export declare class AiChartToolsService {
    executeShowChart(data: Record<string, unknown>): Promise<ChatActionResult>;
}
