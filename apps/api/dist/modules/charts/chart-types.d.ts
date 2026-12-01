export type ChartType = 'spending_period' | 'month_vs_month' | 'by_category' | 'budgets' | 'safe_to_spend' | 'income_vs_expense' | 'top_merchants' | 'spending_calendar' | 'category_trends' | 'upcoming_charges' | 'member_split' | 'goals_debts';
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
    buckets: {
        label: string;
        amount: number;
        isToday: boolean;
    }[];
    average: number;
    bucket: 'day' | 'week' | 'month';
    slotCount: number;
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
    rows: {
        name: string;
        amount: number;
        pct: number;
    }[];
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
    months: {
        label: string;
        income: number;
        expense: number;
        net: number;
    }[];
    net: number;
}
export interface TopMerchantsData {
    kind: 'top_merchants';
    title: string;
    total: number;
    rows: {
        name: string;
        amount: number;
        pct: number;
    }[];
    noMerchantAmount: number;
}
export interface SpendingCalendarCell {
    day: number;
    amount: number | null;
}
export interface SpendingCalendarData {
    kind: 'spending_calendar';
    title: string;
    total: number;
    weekdayLabels: string[];
    topWeekday: number;
    topWeekdayName: string;
    topDayAmount: number;
    weeks: (SpendingCalendarCell | null)[][];
}
export interface CategoryTrendsRow {
    name: string;
    points: number[];
    latest: number;
    changePct: number | null;
}
export interface CategoryTrendsData {
    kind: 'category_trends';
    total: number;
    monthLabel: string;
    monthLabels: string[];
    rows: CategoryTrendsRow[];
}
export interface UpcomingChargeRow {
    date: string;
    dateLabel: string;
    name: string;
    amount: number;
    source: 'subscription' | 'recurring';
}
export interface UpcomingChargesData {
    kind: 'upcoming_charges';
    total: number;
    rows: UpcomingChargeRow[];
    moreCount: number;
}
export interface MemberSplitData {
    kind: 'member_split';
    title: string;
    total: number;
    rows: {
        name: string;
        amount: number;
        pct: number;
    }[];
}
export interface GoalsDebtsData {
    kind: 'goals_debts';
    goals: {
        name: string;
        current: number;
        target: number;
        pct: number;
    }[];
    debts: {
        lentRemaining: number;
        borrowedRemaining: number;
        top: {
            name: string;
            remaining: number;
            direction: 'lent' | 'borrowed';
        }[];
    } | null;
}
export type ChartData = SpendingPeriodData | MonthVsMonthData | ByCategoryData | BudgetsData | SafeToSpendData | IncomeVsExpenseData | TopMerchantsData | SpendingCalendarData | CategoryTrendsData | UpcomingChargesData | MemberSplitData | GoalsDebtsData;
export type ChartRefusal = 'no_data' | 'tier_required' | 'encrypted_full' | 'encrypted_names' | 'balance_unset' | 'rate_limited' | 'invalid_period' | 'not_shared';
