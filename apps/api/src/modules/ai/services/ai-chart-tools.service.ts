import { Injectable } from '@nestjs/common';
import type { ChatActionResult, ChartRequest } from '@budget/shared-types';

export const CHART_TYPES = [
  'spending_period',
  'month_vs_month',
  'by_category',
  'budgets',
  'safe_to_spend',
  'income_vs_expense',
  'top_merchants',
  'spending_calendar',
  'category_trends',
  'upcoming_charges',
  'member_split',
  'goals_debts',
] as const;
export const CHART_PERIODS = [
  'this_week',
  'this_month',
  'last_month',
  'last_3_months',
  'custom',
] as const;

/**
 * `show_chart` — a READ tool that only validates the model's pick and hands the
 * request back as a chat attachment. It does NOT render: the bot chat handler
 * calls ChartsService after the text reply (the in-app chat ignores attachments,
 * so it costs no render). It states no money figures — the summary is
 * deterministic and figure-free, so the narration model has nothing to invent
 * numbers from. Custom dates are validated by ChartsService.
 */
@Injectable()
export class AiChartToolsService {
  async executeShowChart(data: Record<string, unknown>): Promise<ChatActionResult> {
    const type = (CHART_TYPES as readonly unknown[]).includes(data.type)
      ? (data.type as ChartRequest['type'])
      : null;
    const period = (CHART_PERIODS as readonly unknown[]).includes(data.period)
      ? (data.period as ChartRequest['period'])
      : null;
    if (!type || !period) {
      return {
        actionType: 'show_chart',
        success: false,
        errorMessage: 'Invalid chart type or period.',
      };
    }
    const request: ChartRequest = { type, period };
    if (period === 'custom') {
      if (typeof data.startDate === 'string') request.startDate = data.startDate;
      if (typeof data.endDate === 'string') request.endDate = data.endDate;
    }
    return {
      actionType: 'show_chart',
      success: true,
      data: {
        summary:
          'The requested chart is being sent as an image right after this message. State no figures and name no chart or period identifiers; just say the chart follows.',
        attachment: { kind: 'chart', request },
      },
    };
  }
}
