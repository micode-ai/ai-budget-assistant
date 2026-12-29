export interface SafeToSpendBreakdown {
  walletBalance: number;          // Σ converted current balances
  expectedIncome: number;         // 0 if not inferred
  upcomingSubscriptions: number;
  upcomingRecurring: number;
  /** Unpaid instalment and advance payments due by the horizon. */
  upcomingInstallments?: number;
  goalContributions: number;
  buffer: number;
}

export interface SafeToSpendResponse {
  baseCurrency: string;           // user.currencyCode
  safeToSpendToday: number;
  projectedAvailable: number;
  daysRemaining: number;
  horizonDate: string;            // ISO date, end-of-month or next income date
  incomeInferred: boolean;
  fxApproximate: boolean;         // true if any amount was FX-converted
  /** No starting balance and no correction ever set: the wallet counts from zero (ABA-773). */
  walletBalanceUnset?: boolean;
  breakdown: SafeToSpendBreakdown;
  computedAt: string;             // ISO datetime
}

/** One day of the 30-day cash-flow forecast (GET /insights/cash-flow-forecast). */
export interface CashFlowForecastDay {
  date: string;                   // YYYY-MM-DD, local day
  balance: number;                // projected end-of-day balance, base currency
  scheduled: number;              // net scheduled movements that day (income +, charges −)
}

export interface CashFlowForecastEvent {
  date: string;                   // YYYY-MM-DD
  kind: 'income' | 'subscription' | 'recurring' | 'planned' | 'installment' | 'debt' | 'owed';
  label: string;                  // subscription name, recurring expense or income description
  amount: number;                 // signed, base currency
}

export interface CashFlowForecastResponse {
  baseCurrency: string;
  /** Fully encrypted account: no figures at all. */
  encryptionRestricted?: boolean;
  startBalance: number;           // today's wallet balance, base currency
  typicalDailySpend: number;      // everyday spending assumed per day (0 when history is short)
  spendingHistoryShort: boolean;  // < 14 days of history: everyday spending not estimated
  days: CashFlowForecastDay[];    // today first, 31 entries
  events: CashFlowForecastEvent[];
  lowest: { date: string; balance: number };
  endBalance: number;
  fxApproximate: boolean;
  /** No starting balance and no correction ever set: the start counts from zero (ABA-773). */
  walletBalanceUnset?: boolean;
  /**
   * Money others owe the user (lent debts, remaining amount) due within the horizon, kind `owed`.
   * NOT in `days`/`lowest`/`endBalance` — the client adds them only when the user opts in (ABA-786).
   */
  expectedInflows?: CashFlowForecastEvent[];
  /**
   * Average daily income outside any monthly series (freelance, refunds), base currency;
   * 0 when history is short. NOT in `days` — added by the client on opt-in (ABA-787).
   */
  irregularDailyIncome?: number;
  computedAt: string;
}

export interface AffordabilityVerdict {
  affordable: boolean;
  amount: number;
  currencyCode: string;
  safeToSpendToday: number;       // in base currency
  amountInBase: number;
  reasonCode:
    | 'within_safe'               // amount <= safeToSpendToday
    | 'within_available_tight'    // <= projectedAvailable but eats most of it
    | 'over_available'            // exceeds projectedAvailable
    | 'delays_goal'               // affordable but pushes a goal off-track
    | 'wait_until_income'         // affordable only after next inferred income
    | 'currency_unconvertible';   // no exchange rate to base currency: no verdict possible
  goalImpact?: { goalName: string; slipDays: number };
  suggestedDate?: string;         // ISO date, for wait_until_income
  baseCurrency: string;
}

// ── Inflation Shield (Plan 1) ──────────────────────────────
// Forecasts per-product prices from receipt history and recommends what to
// stock up on before it rises. All amounts are in the user's display currency.

export interface ShieldItem {
  canonicalName: string;
  monthlyChangePct: number;   // forecast, % per month (positive = rising)
  currentPrice: number;       // best current unit price, in baseCurrency
  projectedPrice: number;     // forecast unit price at the horizon, baseCurrency
  quantity: number;           // units to stock up now
  projectedSaving: number;    // (projectedPrice - currentPrice) * quantity, baseCurrency
  store: string | null;       // cheapest store (community) or null in Plan 1
  currencyOriginal: string;   // the product's native currency
  affordableToday: boolean;   // stock-up outlay <= projectedAvailable (safe-to-spend)
}

export interface InflationShieldResponse {
  baseCurrency: string;
  items: ShieldItem[];
  basketMonthlyForecastPct: number | null;  // weighted forecast across the basket
  totalProjectedSaving: number;
  savedSoFar: number;         // realized savings to date (0 until Plan 2 tracking ships)
  hasEnoughData: boolean;     // false + empty items below the data threshold
  fxApproximate: boolean;
  computedAt: string;         // ISO datetime
}

// ── Financial Wrapped (ABA-336) ──────────────────────────────
// A Spotify-Wrapped-style year-in-review assembled entirely from existing data.
// Server returns numeric facts only; the mobile client narrates + composes the
// share text from its own i18n so all 9 locales stay the source of truth.

export type WrappedCardType =
  | 'intro'
  | 'total_tracked'
  | 'top_merchant'
  | 'biggest_month'
  | 'top_category'
  | 'category_mix'
  | 'receipts_scanned'
  | 'savings'
  | 'personal_inflation'
  | 'streak'
  | 'biggest_purchase'
  | 'busiest_weekday'
  | 'vs_last_month'
  | 'outro';

export interface WrappedIntroCard {
  type: 'intro';
  year: number;
  month?: number;                 // 1-12 on a monthly deck (ABA-641), absent on the yearly one
  baseCurrency: string;
}

export interface WrappedTotalTrackedCard {
  type: 'total_tracked';
  totalExpenses: number;          // Σ converted into baseCurrency
  totalIncome: number;
  transactionCount: number;       // expenses + incomes rows tracked in the year
  baseCurrency: string;
  fxApproximate: boolean;
}

export interface WrappedTopMerchantCard {
  type: 'top_merchant';
  name: string;
  visits: number;                 // number of expenses at this merchant
  totalSpent: number;             // in baseCurrency
  baseCurrency: string;
  fxApproximate: boolean;
}

export interface WrappedBiggestMonthCard {
  type: 'biggest_month';
  month: string;                  // 'YYYY-MM'
  monthIndex: number;             // 0-11, for client localized month name
  amount: number;                 // in baseCurrency
  baseCurrency: string;
  fxApproximate: boolean;
}

export interface WrappedTopCategoryCard {
  type: 'top_category';
  categoryId: string | null;
  name: string;                   // server name; client re-localizes 'Uncategorized'
  amount: number;                 // in baseCurrency
  percentage: number;             // share of total expenses
  color: string | null;
  baseCurrency: string;
}

export interface WrappedCategoryMixItem {
  categoryId: string | null;
  name: string;
  amount: number;
  percentage: number;
  color: string | null;
}

export interface WrappedCategoryMixCard {
  type: 'category_mix';
  categories: WrappedCategoryMixItem[]; // top N, descending
  baseCurrency: string;
}

export interface WrappedReceiptsScannedCard {
  type: 'receipts_scanned';
  count: number;                  // expenses with source 'ocr'/'notification' this year
}

export interface WrappedSavingsCard {
  type: 'savings';
  netSavings: number;             // income - expenses, in baseCurrency
  savingsRate: number | null;     // netSavings / income, null when no income
  savedVsLastYear: number | null; // netSavings(year) - netSavings(year-1), null when no prior data
  baseCurrency: string;
  fxApproximate: boolean;
}

export interface WrappedPersonalInflationCard {
  type: 'personal_inflation';
  indexPct: number | null;        // Laspeyres personal inflation for the year, null when < 3 products
}

export interface WrappedStreakCard {
  type: 'streak';
  longestStreak: number;          // longest daily-tracking streak (days)
  currentStreak: number;
}

export interface WrappedOutroCard {
  type: 'outro';
  year: number;
  month?: number;                 // 1-12 on a monthly deck
}

// ── Monthly-only cards (ABA-641) ──
export interface WrappedBiggestPurchaseCard {
  type: 'biggest_purchase';
  amount: number;                 // in baseCurrency
  merchant: string | null;
  categoryName: string | null;
  date: string;                   // 'YYYY-MM-DD'
  baseCurrency: string;
  fxApproximate: boolean;
}

export interface WrappedBusiestWeekdayCard {
  type: 'busiest_weekday';
  weekday: number;                // 0 = Sunday … 6 = Saturday (JS getDay)
  amount: number;                 // total spent on that weekday in the month, in baseCurrency
  baseCurrency: string;
  fxApproximate: boolean;
}

export interface WrappedVsLastMonthCard {
  type: 'vs_last_month';
  totalExpenses: number;          // this month, in baseCurrency
  prevTotalExpenses: number;      // previous month, in baseCurrency
  changePct: number;              // (this - prev) / prev * 100, one decimal
  baseCurrency: string;
  fxApproximate: boolean;
}

export type WrappedCard =
  | WrappedIntroCard
  | WrappedTotalTrackedCard
  | WrappedTopMerchantCard
  | WrappedBiggestMonthCard
  | WrappedTopCategoryCard
  | WrappedCategoryMixCard
  | WrappedReceiptsScannedCard
  | WrappedSavingsCard
  | WrappedPersonalInflationCard
  | WrappedStreakCard
  | WrappedBiggestPurchaseCard
  | WrappedBusiestWeekdayCard
  | WrappedVsLastMonthCard
  | WrappedOutroCard;

export interface WrappedResponse {
  year: number;
  month?: number;                 // 1-12 when this is a monthly deck (GET /insights/wrapped?year=&month=)
  /** Anchored monthly deck only (ABA-782): the financial month's first and last day, YYYY-MM-DD. */
  periodStart?: string;
  periodEnd?: string;
  baseCurrency: string;
  generatedAt: string;            // ISO datetime
  hasEnoughData: boolean;         // false → client shows a friendly "not enough yet" state
  fxApproximate: boolean;         // true if any card required FX conversion
  cards: WrappedCard[];           // ordered; only cards that have data are included
}

// ── Net worth (ABA-799) ──────────────────────────────────────
/** All amounts in the display currency. `net = cash + investments + owedToMe − debts`. */
export interface NetWorthParts {
  cash: number;
  investments: number;
  owedToMe: number;
  debts: number;
  net: number;
}

export interface NetWorthMonth extends NetWorthParts {
  month: string; // YYYY-MM; the last entry is the current month, as of now
  /** A holding had no price for that month-end and was valued at average cost. */
  approximate: boolean;
}

export interface NetWorthAccount {
  id: string;
  name: string;
  type: string;
  included: boolean;
  /** Archived by its owner; its figures still count. Absent from an older server. */
  archived?: boolean;
  /** Fully encrypted (tier ≥ 2): no figures can be read. */
  encrypted: boolean;
  /** The account's own net worth today; null when excluded or encrypted. */
  net: number | null;
}

export interface NetWorthResponse {
  currencyCode: string;
  current: NetWorthParts;
  history: NetWorthMonth[]; // 12 entries, oldest first
  accounts: NetWorthAccount[];
  fxApproximate: boolean;
  computedAt: string;
}

// ---- Monthly bills checklist (docs/contracts/monthly-bills-checklist.md) ----

export type BillSource = 'subscription' | 'recurring' | 'installment' | 'debt';
export type BillStatus = 'paid' | 'due' | 'overdue';

export interface BillChecklistItem {
  key: string;
  source: BillSource;
  label: string;
  /** `YYYY-MM-DD`. */
  dueDate: string;
  /** In `baseCurrency`. */
  amount: number;
  status: BillStatus;
  /** Set when status is `paid`: the expense that settled it. */
  paidExpenseId?: string;
  /** A probable payment that was NOT ticked (category-only or amount outside the band). */
  suggestedExpenseId?: string;
  /** A plan payment with no expense tied to it, and the recorded expense that looks like it. */
  link?: { planId: string; paymentId: string; expenseId: string; title: string; date: string; amount: number; currencyCode: string; repeats: boolean };
  /** App route of the owning screen. */
  route: string;
  /**
   * Recurring rows only (ABA-945): what the app's "Record" action prefills — the last instance of
   * the series, in its ORIGINAL currency, plus the series id so the new expense joins the series.
   */
  recordPrefill?: BillRecordPrefill;
}

export interface BillRecordPrefill {
  amount: number;
  currencyCode: string;
  description?: string;
  merchant?: string;
  /** Server category id. */
  categoryId?: string;
  recurringId: string;
  recurringPeriod: 'weekly' | 'monthly' | 'yearly';
}

export interface BillsChecklistResponse {
  baseCurrency: string;
  periodStart: string;
  periodEnd: string;
  items: BillChecklistItem[];
  totalRemaining: number;
  paidCount: number;
  dueCount: number;
  fxApproximate: boolean;
  encryptionRestricted?: boolean;
}

// ---- Needs vs wants split (docs/contracts/needs-vs-wants-split.md) ----

export type SpendingNatureSource = 'user' | 'default' | 'inherited' | 'none';

export interface NeedsWantsMonth {
  /** `YYYY-MM`. */
  month: string;
  essential: number;
  flexible: number;
  unsorted: number;
}

export interface NeedsWantsCategory {
  categoryId: string | null;
  name: string;
  icon?: string | null;
  nature: 'essential' | 'flexible' | null;
  source: SpendingNatureSource;
  /** Current month, in `baseCurrency`. */
  amount: number;
}

export interface NeedsWantsResponse {
  baseCurrency: string;
  months: NeedsWantsMonth[];
  current: { essential: number; flexible: number; unsorted: number; essentialPct: number | null };
  categories: NeedsWantsCategory[];
  fxApproximate: boolean;
  encryptionRestricted?: boolean;
}
