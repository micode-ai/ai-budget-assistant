import type { ChartPeriod, ChartType } from '../charts/chart-types';
import type { ChartDigestCadence } from './chart-digest-schedule.util';

export interface ParsedChartDigest {
  chartType: ChartType;
  period: ChartPeriod;
  cadence: ChartDigestCadence;
  day: number;
  hour: number;
}

/** Keywords accepted in a bot command, per chart type. */
const CHART_WORDS: Record<string, ChartType> = {
  spending: 'spending_period',
  categories: 'by_category',
  category: 'by_category',
  merchants: 'top_merchants',
  merchant: 'top_merchants',
  calendar: 'spending_calendar',
  trends: 'category_trends',
  budgets: 'budgets',
  income: 'income_vs_expense',
  safe: 'safe_to_spend',
  upcoming: 'upcoming_charges',
  goals: 'goals_debts',
};

export const CHART_DIGEST_KEYWORDS = Object.keys(CHART_WORDS);

/**
 * `<chart> <weekly|monthly>` → a schedule. Weekly fires Monday 08:00 (local) and shows
 * the finished week; monthly fires on the 1st at 08:00 and shows `last_month`. Anything else → null.
 */
export function parseChartDigestArgs(args: string): ParsedChartDigest | null {
  const words = args.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length !== 2) return null;
  const chartType = CHART_WORDS[words[0]];
  const cadence = words[1] as ChartDigestCadence;
  if (!chartType || (cadence !== 'weekly' && cadence !== 'monthly')) return null;
  return cadence === 'weekly'
    ? { chartType, cadence, period: 'last_week', day: 1, hour: 8 }
    : { chartType, cadence, period: 'last_month', day: 1, hour: 8 };
}
