import { ChartContext, ChartData } from '../chart-types';
import { buildBudgetsSvg } from './budgets.svg';
import { buildByCategorySvg } from './by-category.svg';
import { buildIncomeVsExpenseSvg } from './income-vs-expense.svg';
import { buildMonthVsMonthSvg } from './month-vs-month.svg';
import { buildSafeToSpendSvg } from './safe-to-spend.svg';
import { buildSpendingPeriodSvg } from './spending-period.svg';
import { buildTopMerchantsSvg } from './top-merchants.svg';

export function buildChartSvg(data: ChartData, ctx: ChartContext): string {
  switch (data.kind) {
    case 'spending_period':
      return buildSpendingPeriodSvg(data, ctx);
    case 'month_vs_month':
      return buildMonthVsMonthSvg(data, ctx);
    case 'by_category':
      return buildByCategorySvg(data, ctx);
    case 'budgets':
      return buildBudgetsSvg(data, ctx);
    case 'safe_to_spend':
      return buildSafeToSpendSvg(data, ctx);
    case 'income_vs_expense':
      return buildIncomeVsExpenseSvg(data, ctx);
    case 'top_merchants':
      return buildTopMerchantsSvg(data, ctx);
    default: {
      const unreachable: never = data;
      throw new Error(`Unknown chart kind: ${JSON.stringify(unreachable)}`);
    }
  }
}
