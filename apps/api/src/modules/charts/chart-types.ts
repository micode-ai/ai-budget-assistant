export type ChartType =
  | 'spending_period'
  | 'month_vs_month'
  | 'by_category'
  | 'budgets'
  | 'safe_to_spend'
  | 'income_vs_expense'
  | 'top_merchants';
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
export interface IncomeVsExpenseData {
  kind: 'income_vs_expense';
  /** Oldest first; at most 6 (months before the account's first transaction are not drawn). The last one is the current month, elapsed days only. */
  months: { label: string; income: number; expense: number; net: number }[];
  /** Sum of the drawn months' income minus expenses; negative = overspent. */
  net: number;
}
export interface TopMerchantsData {
  kind: 'top_merchants';
  title: string;
  /** Total of merchant-attributed spend. */
  total: number;
  rows: { name: string; amount: number; pct: number }[]; // <= 7 rows, last may be "Other"
  /** Spend on rows with no merchant (excluded from the ranking); > 0 shows a footnote. */
  noMerchantAmount: number;
}

export type ChartData =
  | SpendingPeriodData
  | MonthVsMonthData
  | ByCategoryData
  | BudgetsData
  | SafeToSpendData
  | IncomeVsExpenseData
  | TopMerchantsData;
export type ChartRefusal =
  | 'no_data'
  | 'tier_required'
  | 'encrypted_full'
  | 'encrypted_names'
  | 'balance_unset'
  | 'rate_limited'
  | 'invalid_period';
