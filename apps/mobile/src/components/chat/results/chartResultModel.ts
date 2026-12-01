import type { AdhocChartSpec, AdhocSeries, ChartDataPoint, ChartRefusal } from '@budget/shared-types';
import type { FileExportResult } from '@/services/fileExport';

/** App-level failure codes `draw_chart` returns beside the shared chart refusals (see ai-chart-tools.service.ts). */
type DrawChartFailure = 'chart_failed' | 'invalid_request';

/** Codes a failed `draw_chart` can carry: the shared-types `ChartRefusal` list plus the two failure codes. */
export const CHART_REFUSALS = [
  'no_data',
  'tier_required',
  'encrypted_full',
  'encrypted_names',
  'rate_limited',
  'invalid_period',
  'not_shared',
  'balance_unset',
  'chart_failed',
  'invalid_request',
] as const satisfies readonly (ChartRefusal | DrawChartFailure)[];

export type ChartRefusalCode = (typeof CHART_REFUSALS)[number];

/** The refusal code carried by a failed `draw_chart` result, or null for an unknown / absent one. */
export function chartRefusalCode(
  errorMessage: string | undefined,
  data: Record<string, unknown> | undefined,
): ChartRefusalCode | null {
  const raw = (data?.refusal as string | undefined) ?? errorMessage;
  return (CHART_REFUSALS as readonly string[]).includes(raw ?? '') ? (raw as ChartRefusalCode) : null;
}

/**
 * The code a failed `draw_chart` card shows: its own code when recognised, else `chart_failed`.
 * A raw `errorMessage` is never shown for a chart (it may be an internal error text).
 */
export function drawChartFailureCode(
  errorMessage: string | undefined,
  data: Record<string, unknown> | undefined,
): ChartRefusalCode {
  return chartRefusalCode(errorMessage, data) ?? 'chart_failed';
}

/** One point per server row, in the server's order. The amounts are the server's, never recomputed. */
export function chartPoints(series: AdhocSeries): ChartDataPoint[] {
  // A weekday with no elapsed day yet is value 0 in a muted colour: not data, never a "no spending" bar.
  return series.rows.map((r) =>
    r.future ? { label: r.label, value: r.amount, color: FUTURE_BAR_COLOR } : { label: r.label, value: r.amount },
  );
}

const FUTURE_BAR_COLOR = 'rgba(148, 163, 184, 0.3)';

/** Same plain format `CategoryBreakdownResult` uses for amounts. */
export function formatChartAmount(value: number, currency: string): string {
  return `${Number(value || 0).toFixed(2)} ${currency}`.trim();
}

export interface ChartNotes {
  approx: boolean;
  /** The cap that was hit (only the latest rows were read), as reported by the server, or null. */
  truncated: number | null;
  matched: number | null;
  /** Merchant grouping: spend with no store, left out of the rows and the total; null when none. */
  noMerchant: number | null;
  /** Item grouping: refunds exist in the window and are not subtracted per item. */
  refundsNotNetted: boolean;
}

export function chartNotes(series: AdhocSeries): ChartNotes {
  return {
    approx: series.fxApproximate === true,
    truncated: series.truncated ? (series.truncatedLimit ?? null) : null,
    matched: series.matchedCount != null && series.matchedCount > 0 ? series.matchedCount : null,
    noMerchant: series.noMerchantAmount > 0 ? series.noMerchantAmount : null,
    refundsNotNetted: series.refundsNotNetted === true,
  };
}

/** True when the result is a clarification question: the text bubble asks, the card draws nothing. */
export function isClarification(data: Record<string, unknown> | undefined): boolean {
  return data?.needsClarification === true;
}

export type ShareOutcome = 'ok' | 'upgrade' | 'failed' | 'cancelled';

/** Fetch the server PNG and hand it to the share sheet; maps every way that can end to one outcome. */
export async function shareChart(
  spec: AdhocChartSpec,
  deps: {
    adhocImage: (spec: AdhocChartSpec) => Promise<Blob>;
    shareFile: (blob: Blob, fileName: string) => Promise<FileExportResult>;
  },
): Promise<ShareOutcome> {
  try {
    const blob = await deps.adhocImage(spec);
    const result = await deps.shareFile(blob, 'chart.png');
    if (result.status === 'error') return 'failed';
    if (result.status === 'cancelled') return 'cancelled';
    return 'ok';
  } catch (e) {
    const err = e as { status?: number; code?: string } | null;
    return err?.status === 403 && err?.code === 'TIER_REQUIRED' ? 'upgrade' : 'failed';
  }
}
