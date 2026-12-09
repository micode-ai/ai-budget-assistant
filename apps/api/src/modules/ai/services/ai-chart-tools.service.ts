import { Injectable, Logger } from '@nestjs/common';
import type { ChatActionResult, ChartRequest } from '@budget/shared-types';
import { AdhocChartService } from '../../charts/adhoc/adhoc-chart.service';
import { normalizeSpec } from '../../charts/adhoc/adhoc-spec.util';
import type { AdhocSeries } from '../../charts/adhoc/adhoc-chart.types';
import type { ChartRefusal } from '../../charts/chart-types';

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
  private readonly logger = new Logger(AiChartToolsService.name);

  constructor(private readonly adhocCharts: AdhocChartService) {}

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

  /**
   * `draw_chart` — a READ tool for an ad-hoc chart about a subject. The model only fills the narrow
   * spec (enums + the subject as typed); every number comes from `AdhocChartService`. The account
   * and user are the ones the chat already runs under, never anything from the tool args.
   */
  async executeDrawChart(
    data: Record<string, unknown>,
    accountId: string,
    userId: string
  ): Promise<ChatActionResult> {
    const spec = normalizeSpec(data);
    if (!spec) {
      return {
        actionType: 'draw_chart',
        success: false,
        errorMessage: 'invalid_request',
        data: { refusal: 'invalid_request' },
      };
    }
    let outcome: Awaited<ReturnType<AdhocChartService['getSeries']>>;
    try {
      outcome = await this.adhocCharts.getSeries(userId, accountId, spec);
    } catch (e) {
      // Never let the raw error text reach the narration or the app card: a fixed code only.
      this.logger.warn(`draw_chart failed for account ${accountId}: ${(e as Error)?.message ?? e}`);
      return {
        actionType: 'draw_chart',
        success: false,
        errorMessage: 'chart_failed',
        data: { refusal: 'chart_failed' },
      };
    }
    if (outcome.ok) {
      return {
        actionType: 'draw_chart',
        success: true,
        data: { series: outcome.series, attachment: { kind: 'adhoc_chart', spec } },
      };
    }
    if ('needsClarification' in outcome) {
      return {
        actionType: 'draw_chart',
        success: true,
        data: { needsClarification: true, names: outcome.names },
      };
    }
    return {
      actionType: 'draw_chart',
      success: false,
      errorMessage: outcome.refusal,
      data: { refusal: outcome.refusal },
    };
  }
}

/** `draw_chart`-only failure codes, beside the shared chart refusals. */
export type DrawChartFailure = 'chart_failed' | 'invalid_request';

/** One English sentence per refusal; the narration model says it in the user's language. */
const DRAW_CHART_REFUSAL_REASONS: Record<ChartRefusal | DrawChartFailure, string> = {
  no_data: 'there is no matching data for that subject and period',
  tier_required:
    'this chart needs a Pro subscription (the free plan covers spending by category for this week or this month)',
  encrypted_full: 'the account is fully end-to-end encrypted, so it cannot be charted on the server',
  encrypted_names:
    'the account is end-to-end encrypted, so names cannot be read on the server (only a spending-over-time chart without a subject works)',
  balance_unset: 'this chart is not available here',
  rate_limited: 'too many charts were requested in the last few minutes; try again shortly',
  invalid_period: 'the custom date range is invalid',
  not_shared: 'this chart is not available here',
  chart_failed: 'something went wrong while preparing the chart; try again later',
  invalid_request: 'the chart request could not be understood',
};
/** Said for any failure without a known code. The raw `errorMessage` is never forwarded. */
const DRAW_CHART_GENERIC_REASON = DRAW_CHART_REFUSAL_REASONS.chart_failed;

/** The user's "today" for narration when the caller has no timezone: UTC. */
const utcToday = (): string => new Date().toISOString().slice(0, 10);

/**
 * The tool-result JSON the narration turn sees for `draw_chart`. Bots get the image after the
 * text, so they see NO figure at all (no total, amounts or rows) — the caption on the image carries
 * them. The app draws the chart from `actionResult.data.series` itself, so its narration may name
 * the total (and the merchantless spend a merchant grouping leaves out) in its currency, but never
 * the per-row amounts. A failure is narrated only from a fixed sentence, never from `errorMessage`.
 * `endDate` is narrated clamped to `today` (never before `startDate`), so `this_year` is not named
 * as running to Dec 31; the series keeps its own window.
 */
export function drawChartNarration(
  result: ChatActionResult,
  supportsChartAttachments: boolean,
  today: string = utcToday()
): Record<string, unknown> {
  const data = (result.data ?? {}) as {
    series?: AdhocSeries;
    needsClarification?: boolean;
    names?: string[];
    refusal?: string;
  };
  if (data.needsClarification) {
    return {
      needsClarification: true,
      names: data.names ?? [],
      instruction: 'Ask the user which one they mean, listing these names. Draw nothing yet.',
    };
  }
  if (!result.success || !data.series) {
    const known = data.refusal && Object.prototype.hasOwnProperty.call(DRAW_CHART_REFUSAL_REASONS, data.refusal);
    return {
      chartDrawn: false,
      reason: known
        ? DRAW_CHART_REFUSAL_REASONS[data.refusal as ChartRefusal | DrawChartFailure]
        : DRAW_CHART_GENERIC_REASON,
      instruction: 'Say in one short sentence that the chart could not be drawn and why. State no figures.',
    };
  }
  const s = data.series;
  const clampedEnd = s.endDate > today ? (today < s.startDate ? s.startDate : today) : s.endDate;
  const base = {
    chartDrawn: true,
    subjectLabel: s.subjectLabel,
    appliedGroupBy: s.appliedGroupBy,
    appliedForm: s.appliedForm,
    alternatives: s.alternatives,
    matchedCount: s.matchedCount,
    startDate: s.startDate,
    endDate: clampedEnd,
    fxApproximate: s.fxApproximate,
    truncated: s.truncated,
    ...(s.refundsNotNetted ? { refundsNotNetted: true } : {}),
  };
  const refundNote = s.refundsNotNetted
    ? ' Mention briefly that refunds are not subtracted per item (refundsNotNetted).'
    : '';
  if (supportsChartAttachments) {
    return {
      ...base,
      instruction:
        'The chart is sent as an image right after this message. State no figures; name the period only from startDate/endDate; if alternatives are listed, offer them in one sentence.' + refundNote,
    };
  }
  const noMerchant = s.noMerchantAmount > 0;
  return {
    ...base,
    total: s.total,
    currency: s.currency,
    ...(noMerchant ? { noMerchantAmount: s.noMerchantAmount } : {}),
    instruction:
      'The chart is shown in the app under this message. Do not list per-item amounts; name the period only from startDate/endDate; if alternatives are listed, offer them in one sentence.' +
      (noMerchant
        ? ' Mention that noMerchantAmount of spending has no store and is not in the total.'
        : '') +
      refundNote,
  };
}

const fmtAmount = (n: number): string => n.toFixed(2);

/**
 * The conversation-history note a successful `draw_chart` leaves behind, stored as a `system`
 * ChatMessage (never sent to the client). Without it the next turn sees only the narration ("the
 * chart is below") and has no idea what the image showed: asked "what is in Inne?" — "Inne" being
 * the Polish "Other" slice — the model looked up an account CATEGORY named "Inne" and answered with
 * a total ten times the chart's. The note lists every slice and what the "Other" slice holds, and
 * says that the "Other" slice is not a category. `null` when nothing was drawn.
 */
export function drawChartHistoryNote(result: ChatActionResult): string | null {
  const s = (result.data as { series?: AdhocSeries } | undefined)?.series;
  if (!result.success || !s || s.rows.length === 0) return null;
  const cur = s.currency;
  const subject = s.subjectLabel
    ? `${s.subjectKind ?? 'subject'} «${s.subjectLabel}»`
    : `all ${s.measure === 'income' ? 'income' : 'spending'}`;
  const slices = s.rows
    .filter((r) => !r.future)
    .map((r) => `${r.label} ${fmtAmount(r.amount)}`)
    .join('; ');
  const lines = [
    `[Chart context] The chart just shown to the user ("${s.title}"): ${s.measure}, ${subject}, ` +
      `grouped by ${s.appliedGroupBy}, ${s.startDate}..${s.endDate}, total ${fmtAmount(s.total)} ${cur}. ` +
      `Slices (${cur}): ${slices}.`,
  ];
  const o = s.other;
  if (o && o.rows.length > 0) {
    const more = o.moreCount > 0 ? `; and ${o.moreCount} more totalling ${fmtAmount(o.moreAmount)}` : '';
    lines.push(
      `«${o.label}» is the chart's catch-all slice for the smaller rows of this chart — it is NOT a ` +
        `category of the account. It holds (${cur}): ` +
        o.rows.map((r) => `${r.label} ${fmtAmount(r.amount)}`).join('; ') +
        `${more}. If the user asks what is in «${o.label}» (or "other"), answer from this list; ` +
        `do not look up a category with that name.`
    );
  }
  return lines.join('\n');
}
