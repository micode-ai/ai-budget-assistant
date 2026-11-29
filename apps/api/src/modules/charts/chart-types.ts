export type ChartType =
  | 'spending_period'
  | 'month_vs_month'
  | 'by_category'
  | 'budgets'
  | 'safe_to_spend';
export type ChartPeriod = 'this_week' | 'this_month' | 'last_month' | 'last_3_months' | 'custom';
export interface ChartRequest {
  type: ChartType;
  period: ChartPeriod;
  startDate?: string;
  endDate?: string;
}
export interface ChartContext {
  lang: string;
  currency: string;
  locale: string;
  fxApproximate: boolean;
}
export interface SpendingPeriodData {
  kind: 'spending_period';
  title: string;
  total: number;
  changePct: number | null;
  buckets: { label: string; amount: number; isToday: boolean }[];
  average: number;
  bucket: 'day' | 'week' | 'month';
  /** Slots in the FULL window (days/weeks/months). Bars are laid out on these, drawn only for elapsed `buckets`. */
  slotCount: number;
  /** Axis label of every slot, future ones included (never a bar); falls back to the bucket labels. */
  slotLabels?: string[];
}
export interface MonthVsMonthData {
  kind: 'month_vs_month';
  currentLabel: string;
  previousLabel: string;
  currentCumulative: number[];
  previousCumulative: number[];
  dayOfMonth: number;
  currentTotal: number;
  previousToSameDay: number;
}
export interface ByCategoryData {
  kind: 'by_category';
  title: string;
  total: number;
  rows: { name: string; amount: number; pct: number }[]; // <= 7 rows, last may be "Other"
}
export interface BudgetsData {
  kind: 'budgets';
  rows: {
    name: string;
    spent: number;
    limit: number;
    projected: number;
    elapsedFraction: number;
  }[];
}
export interface SafeToSpendData {
  kind: 'safe_to_spend';
  wallet: number;
  obligations: number;
  expectedIncome: number;
  spendable: number;
  perDay: number;
  daysLeft: number;
}
export type ChartData =
  | SpendingPeriodData
  | MonthVsMonthData
  | ByCategoryData
  | BudgetsData
  | SafeToSpendData;
export type ChartRefusal =
  | 'no_data'
  | 'tier_required'
  | 'encrypted_full'
  | 'encrypted_names'
  | 'balance_unset'
  | 'rate_limited'
  | 'invalid_period';
