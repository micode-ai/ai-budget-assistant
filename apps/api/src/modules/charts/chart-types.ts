export type ChartType =
  | 'spending_period'
  | 'month_vs_month'
  | 'by_category'
  | 'budgets'
  | 'safe_to_spend'
  | 'income_vs_expense'
  | 'top_merchants'
  | 'spending_calendar'
  | 'category_trends'
  | 'upcoming_charges'
  | 'member_split'
  | 'goals_debts';
export type ChartPeriod = 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'last_3_months' | 'custom';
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

export interface SpendingCalendarCell {
  /** Day of the month (1-31) drawn in the cell. */
  day: number;
  /** Net spend of an elapsed day (never negative here); `null` = a day that has not happened yet (drawn as an outline, never as 0). */
  amount: number | null;
}
export interface SpendingCalendarData {
  kind: 'spending_calendar';
  /** Localised month (and year) of the window. */
  title: string;
  /** Net spend of the elapsed days, clamped at 0. */
  total: number;
  /** Short weekday names, Monday first. */
  weekdayLabels: string[];
  /** 0 = Monday .. 6 = Sunday: the weekday with the most spend. */
  topWeekday: number;
  /** Long, localised name of `topWeekday`. */
  topWeekdayName: string;
  /** Spend of the single most expensive day. */
  topDayAmount: number;
  /** Monday-first weeks (2-6); `null` = a day outside the month window. */
  weeks: (SpendingCalendarCell | null)[][];
}
export interface CategoryTrendsRow {
  name: string;
  /** Net spend per month, oldest first (one per drawn month; the last is the running month, elapsed days only). */
  points: number[];
  latest: number;
  /** Latest vs the average of the earlier drawn months, whole percent; `null` when that average is 0. */
  changePct: number | null;
}
export interface CategoryTrendsData {
  kind: 'category_trends';
  /** Net spend of the latest month across ALL categories. */
  total: number;
  /** Localised name of the latest (running) month. */
  monthLabel: string;
  /** Short month labels, oldest first; same length as every row's `points`. */
  monthLabels: string[];
  rows: CategoryTrendsRow[]; // <= 6
}

export interface UpcomingChargeRow {
  /** Calendar day `YYYY-MM-DD` of the charge. */
  date: string;
  /** Localised short date. */
  dateLabel: string;
  name: string;
  /** In the user's currency. */
  amount: number;
  source: 'subscription' | 'recurring' | 'installment';
}
export interface UpcomingChargesData {
  kind: 'upcoming_charges';
  /** Sum of EVERY charge in the next 30 days (rows beyond the 7 drawn included). */
  total: number;
  /** Soonest first, at most 7. */
  rows: UpcomingChargeRow[];
  /** Charges that did not fit in `rows`. */
  moreCount: number;
}
export interface MemberSplitData {
  kind: 'member_split';
  title: string;
  total: number;
  rows: { name: string; amount: number; pct: number }[]; // <= 7 rows, last may be "Other"
}
export interface GoalsDebtsData {
  kind: 'goals_debts';
  /** Active goals, at most 4; amounts in the user's currency, `pct` already capped at 100. */
  goals: { name: string; current: number; target: number; pct: number }[];
  /** Open (not fully repaid) debts in the user's currency, or null when there are none. */
  debts: {
    lentRemaining: number;
    borrowedRemaining: number;
    /** Top counterparties by remaining amount, at most 3. */
    top: { name: string; remaining: number; direction: 'lent' | 'borrowed' }[];
  } | null;
}

export type ChartData =
  | SpendingPeriodData
  | MonthVsMonthData
  | ByCategoryData
  | BudgetsData
  | SafeToSpendData
  | IncomeVsExpenseData
  | TopMerchantsData
  | SpendingCalendarData
  | CategoryTrendsData
  | UpcomingChargesData
  | MemberSplitData
  | GoalsDebtsData;
export type ChartRefusal =
  | 'no_data'
  | 'tier_required'
  | 'encrypted_full'
  | 'encrypted_names'
  | 'balance_unset'
  | 'rate_limited'
  | 'invalid_period'
  | 'not_shared';
