import type { ChartLoader } from './chart-loader';
import { budgetsLoader } from './budgets.loader';
import { byCategoryLoader } from './by-category.loader';
import { categoryTrendsLoader } from './category-trends.loader';
import { goalsDebtsLoader } from './goals-debts.loader';
import { incomeVsExpenseLoader } from './income-vs-expense.loader';
import { memberSplitLoader } from './member-split.loader';
import { monthVsMonthLoader } from './month-vs-month.loader';
import { safeToSpendLoader } from './safe-to-spend.loader';
import { spendingCalendarLoader } from './spending-calendar.loader';
import { spendingPeriodLoader } from './spending-period.loader';
import { topMerchantsLoader } from './top-merchants.loader';
import { upcomingChargesLoader } from './upcoming-charges.loader';

export const CHART_LOADERS: readonly ChartLoader[] = [
  budgetsLoader,
  byCategoryLoader,
  categoryTrendsLoader,
  goalsDebtsLoader,
  incomeVsExpenseLoader,
  memberSplitLoader,
  monthVsMonthLoader,
  safeToSpendLoader,
  spendingCalendarLoader,
  spendingPeriodLoader,
  topMerchantsLoader,
  upcomingChargesLoader,
];
